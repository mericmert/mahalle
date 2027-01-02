import { PLACES } from '../data/places.js';
import { INSIDE_DOOR } from '../world/cafeMap.js';
import { drawTune } from '../ui/drawGames.js';
import { drawRing, drawEcho, drawRoute } from '../ui/drawBreakers.js';
import { BREAKERS } from './breakers.js';
import { TuneGame, toolCost, hackTime, has, isFreed, keysHeld, relayOpen, freeZone, allFreed, zoneOf } from './hack.js';

/** Every way to break in: what to tell the player and how to draw it. Rules: TuneGame in hack.js, the others in breakers.js. */
const WAYS = {
  tune: {
    draw: drawTune,
    hint: 'Fareyi oynat: sağ sol sıklığı, yukarı aşağı yüksekliği değiştirir. Kırmızı dalganın üstüne getir ve bekle. W A S D de olur.',
  },
  ring: {
    draw: drawRing,
    hint: 'Işık turkuaz boşluğa girince tıkla ya da Boşluk’a bas. Erken ya da geç basarsan süre kaybedersin.',
  },
  echo: { draw: drawEcho, hint: 'Yanan okları izle, sonra aynı sırayla bas: W A S D, ok tuşları ya da tıkla.' },
  route: {
    draw: drawRoute,
    hint: 'Turkuaz kareyi sağdaki çıkışa götür, kırmızılara değme. W A S D, ok tuşları ya da gideceğin yöne tıkla.',
  },
};
const NAMES = { warden: 'Bekçi', watcher: 'Gözcü', courier: 'Kurye' };

/** Methods of the Director (see the end of director.js): the deck's tools, hacking, and being caught. Rules are in hack.js. */
export const hacking = {
  // ---- Deck --------------------------------------------------------------
  scan() {
    if (this.scanCool) return;
    this.scanCool = 8;
    this.hands.glance();
    this.robots.scan = 6;
    this.takeover.pulse(this.p.pos.x, this.p.pos.z, 60);
    this.audio.scan();
  },
  lure() {
    if (!this.spend(toolCost(this.s, 'lure'))) return;
    this.hands.glance();
    const y = this.cam.yaw,
      p = this.p.pos,
      d = Math.max(2, this.world.raycast(p.x, p.z, Math.sin(y), Math.cos(y), 13, 1) - 0.8),
      x = p.x + Math.sin(y) * d,
      z = p.z + Math.cos(y) * d,
      n = this.robots.noise(x, z, 18);
    this.takeover.pulse(x, z, 18, 0xffb02e);
    this.audio.tone(980, 980, 0.12, 0.1, 'square');
    this.audio.tone(980, 980, 0.12, 0.1, 'square', 0.25);
    this.ui.toast(n ? `${n} robot sese bakmaya gidiyor` : 'Sesi duyacak kadar yakın robot yok');
  },
  freeze() {
    const r = this.target_;
    if (!has(this.s, 'freeze')) return this.ui.toast('Dondurma kilitli. Geliştirmeler için K’ye bas.');
    if (!r) return this.ui.toast('Menzildeki bir robota bak');
    if (r.stun > 0 || !this.spend(toolCost(this.s, 'freeze'))) return;
    r.stun = 12;
    this.hands.glance();
    this.audio.zap();
    this.takeover.pulse(r.x, r.z, 4);
  },
  blackout() {
    if (!has(this.s, 'blackout')) return this.ui.toast('Karartma kilitli. Geliştirmeler için K’ye bas.');
    if (!this.spend(toolCost(this.s, 'blackout'))) return;
    this.hands.glance();
    const p = this.p.pos;
    for (const r of this.robots.list)
      if (r.hostile && Math.hypot(r.x - p.x, r.z - p.z) < 30) {
        r.blind = 8;
        r.meter = 0;
        if (r.state === 'chase') r.state = 'return';
      }
    this.takeover.pulse(p.x, p.z, 30);
    this.audio.down();
  },

  /** One hacking game, whatever is being hacked. The world keeps moving while it runs. kind: see WAYS. */
  tune(title, layers, drift, onEnd, kind = 'tune') {
    const time = hackTime(this.s, layers),
      m = (this.lastTune = kind === 'tune' ? new TuneGame(layers, time, { drift }) : new BREAKERS[kind](layers, time));
    let wait = 0,
      was = true, // the click that opened the game does not count
      v;
    const quit = () => end(false, true);
    const end = (won, left) => {
      this.abort = null;
      this.activity = null;
      this.closePanel();
      onEnd(won, left);
    };
    this.abort = () => end(false, true);
    this.p.v = 0;
    this.p.sneak = false;
    this.openPanel(() => (v = this.ui.game(title, WAYS[kind].hint)), quit);
    this.activity = this.onPhone = (dt, held, axis) => {
      const e = m.done
        ? null
        : kind === 'tune'
          ? m.update(dt, axis.x, axis.y, axis.to)
          : m.update(dt, { x: axis.x, y: axis.y, press: held && !was, to: axis.to });
      was = held;
      if (e === 'lock') this.audio.lock(m.layer);
      else if (e === 'miss') this.audio.tone(190, 120, 0.16, 0.09, 'square');
      WAYS[kind].draw(v.g, m);
      if (!m.done) return;
      if (!wait) {
        v.hint(m.won ? 'İçeridesin.' : 'İzin bulundu. Çık!');
        m.won ? this.audio.spark() : this.audio.down();
      }
      if ((wait += dt) > 0.9) end(m.won, false);
    };
  },
  failed(left) {
    if (left) return;
    this.trace(has(this.s, 'quiet') ? 10 : 20);
    this.robots.noise(this.p.pos.x, this.p.pos.z, 24);
    this.ui.toast('Hack başarısız. Seni duydular.');
  },
  breach() {
    const r = this.target_;
    if (!r || this.activity) return;
    if (this.p.aboard) return this.ui.toast(this.p.driving ? 'Hacklemek için arabadan in' : 'Hacklemek için scooter’dan in');
    const s = this.s,
      extra = this.robots.reserve.includes(r); // out for a daily operation, yours only until it ends
    r.held = true;
    this.p.yaw = Math.atan2(r.x - this.p.pos.x, r.z - this.p.pos.z);
    this.tune(
      `${NAMES[r.type]} ${r.id}`,
      r.type === 'courier' ? 1 : 2,
      0,
      (won, left) => {
        r.held = false;
        if (!won) {
          if (r.type !== 'courier') this.failed(left);
          return;
        }
        if (extra) r.mine = true;
        else s.turned.push(r.id);
        this.robots.sync();
        this.takeover.pulse(r.x, r.z, 6);
        const z = r.zone && zoneOf(r.zone);
        if (z && !isFreed(s, z.id)) {
          const k = keysHeld(s, z.id);
          this.ui.toast(
            k >= z.need ? `${z.name}: verici savunmasız` : `${z.name}: ${z.need} robottan ${k} tanesi senin`,
            k >= z.need,
          );
        }
        this.give({ xp: extra ? 8 : r.type === 'courier' ? 15 : 30 });
        if (extra) return void this.save();
        if (s.turned.length === 1) this.chat.line('hello');
        else if (r.type === 'warden' && !s.metAlly) {
          s.metAlly = true;
          this.chat.line('ally');
        }
        this.event(`turn:${r.id}`);
      },
      r.type === 'watcher' ? 'route' : 'tune',
    );
  },
  hackRelay(z) {
    const s = this.s;
    if (!relayOpen(s, z.id)) {
      this.audio.down();
      return this.chat.line('shield');
    }
    this.tune(`Verici: ${z.name}`, 3, 0.045, (won, left) => {
      if (!won) return this.failed(left);
      freeZone(s, z.id);
      this.robots.sync();
      this.takeover.pulse(z.relay.x, z.relay.z, 70);
      this.trace(-40);
      this.revival.show(s);
      this.ui.toast(`${z.name} özgür, ışıkları yandı`, true);
      this.give({ xp: 90, mood: 15 });
      this.chat.line(`relay${s.freed.length}`);
      this.event(`zone:${z.id}`);
      if (allFreed(s)) this.event('allzones');
    });
  },
  hackDock() {
    this.tune(
      'Scooter istasyonu',
      2,
      0,
      (won, left) => {
        if (!won) return this.failed(left);
        this.s.scooter = true;
        this.p.parkScooter(PLACES.dock.x, PLACES.dock.z, PLACES.dock.yaw);
        this.ui.toast('Scooter artık senin', true);
        this.give({ xp: 25 });
        this.event('scooter');
      },
      'ring',
    );
  },
  core() {
    const s = this.s;
    if (s.coreDown) return this.chat.line('idle');
    if (!allFreed(s)) {
      this.audio.down();
      return this.chat.line('denied');
    }
    this.tune('ZİFİR çekirdeği', 4, 0.065, (won, left) => {
      if (!won) {
        this.chat.line('alone');
        return this.failed(left);
      }
      s.coreDown = true;
      this.trace(-100);
      this.takeover.pulse(PLACES.entrance.x, PLACES.entrance.z, 160);
      this.audio.spark();
      this.chat.line('down');
      this.give({ xp: 200, mood: 40, energy: 40 });
      this.event('core');
      this.save();
    });
  },
  /** Caught by a warden. Progress and sparks are never taken away. */
  caught(r) {
    if (this.grace > 0) return;
    const s = this.s;
    this.abort?.();
    s.caught++;
    if (s.shields > 0) {
      s.shields--;
      this.grace = 3.5;
      for (const q of this.robots.list)
        if (q.hostile && Math.hypot(q.x - this.p.pos.x, q.z - this.p.pos.z) < 12) {
          q.stun = 7;
        }
      this.takeover.pulse(this.p.pos.x, this.p.pos.z, 12);
      this.audio.zap();
      this.ui.toast('Kalkan kullanıldı. Kaç!', true);
      return void this.save();
    }
    if (this.p.riding) this.p.dismount();
    if (this.p.driving) this.p.leave();
    this.ui.flash();
    this.audio.down();
    const op = this.ops.caught();
    this.trials.stop();
    this.robots.reset();
    this.grace = 2;
    this.desk.clear();
    this.p.mode = 'walk';
    this.crouch = 0;
    this.p.sneak = false;
    this.p.teleport(INSIDE_DOOR.x, INSIDE_DOOR.z, INSIDE_DOOR.yaw);
    this.cam.yaw = INSIDE_DOOR.yaw;
    s.energy = Math.max(10, s.energy - 20);
    s.trace = Math.max(0, s.trace - 40);
    this.chat.line(op ? 'opCaught' : s.caught < 3 ? 'caught' : 'caughtAgain');
    this.save();
  },
};
