import { addDeed } from './powers.js';
import { PourGame, BreathGame, FocusTimer } from './minigames.js';
import { drawPour, drawBreath } from '../ui/drawGames.js';
import { treat } from './treats.js';
import { front } from './spots.js';

/**
 * Methods of the Director (see the end of director.js): pouring tea, sitting on a bench, breathing, the real focus timer.
 * While one runs, `this.activity(dt, held, axis)` is called every frame instead of looking for prompts.
 */
export const activities = {
  leaveSeat(b) {
    const q = front(b, 0.85);
    this.p.mode = 'walk';
    this.p.teleport(q.x, q.z, b.yaw);
    this.grace = 1.5;
  },
  endActivity() {
    this.activity = null;
    this.closePanel();
  },
  pour() {
    const m = (this.lastPour = new PourGame()),
      says = [
        'Dem koymak için E, Boşluk ya da fareyi basılı tut. Çizgilerin arasında bırak.',
        'Şimdi ikinci çizgilere kadar sıcak su.',
      ];
    let t = 0,
      wait = 0,
      armed = false,
      v;
    this.openPanel(
      () => (v = this.ui.game('Çay doldur', says[0])),
      () => this.endActivity(),
    );
    this.activity = (dt, held) => {
      t += dt;
      if (!held) armed = true;
      if (!m.done) {
        m.update(dt, held && armed);
        v.hint(says[m.stage] ?? '');
      }
      drawPour(v.g, m, t);
      if (!m.done) return;
      if (!wait) {
        const k = m.score;
        this.s.pours++;
        this.s.bestPour = Math.max(this.s.bestPour, k);
        v.hint(k > 90 ? `%${k}. Tam tavşan kanı.` : k > 55 ? `%${k}. Güzel bir çay.` : `%${k}. İçilir. Zar zor.`);
        this.audio.chime();
      }
      if ((wait += dt) > 2) {
        this.endActivity();
        this.give({ xp: 10 + m.score * 0.25 });
        this.hands.take(treat('tea', 'Çay', { energy: Math.round(25 + m.score * 0.35), mood: 4 }));
        this.event('pour');
      }
    };
  },
  sit(b) {
    const stand = () => {
      this.activity = null;
      this.leaveSeat(b);
      this.closePanel();
    };
    this.p.mode = 'sit';
    this.p.sneak = false;
    this.p.teleport(b.x, b.z, b.yaw);
    this.p.pos.x += Math.sin(b.yaw) * 0.08;
    this.p.pos.z += Math.cos(b.yaw) * 0.08;
    this.activity = () => {};
    this.openPanel(
      () =>
        this.ui.choose(
          'Otur biraz',
          'Robotlar kıpırdamadan oturanlara bakmaz. İzini silmek için 30 saniye nefes al ya da gerçek bir sayaç başlatıp senin için önemli bir şey yap. Biten sayaç bir kıvılcım kazandırır.',
          [
            ['Nefes al, 30 sn', () => this.breathe(b)],
            ['Odaklan, 10 dk', () => this.focus(b, 10)],
            ['Odaklan, 25 dk', () => this.focus(b, 25)],
          ],
          stand,
        ),
      stand,
    );
  },
  /** The booth in front of the mall brings any car you own; with only one there is nothing to choose. */
  valet() {
    const cars = this.s.merc.won ? [this.polo, this.merc] : [this.polo];
    if (cars.length < 2) return this.callCar(this.polo);
    this.openPanel(() =>
      this.ui.choose(
        'Vale kulübesi',
        'Hangi arabanı getirelim? Nerede bırakmış olursan ol, kulübenin önüne gelir.',
        cars.map((c) => [
          c.fetch,
          () => {
            this.closePanel();
            this.callCar(c);
          },
        ]),
        this.closePanel,
      ),
    );
  },
  callCar(c) {
    const other = c === this.polo ? this.merc : this.polo,
      bays = [c.home, other.home],
      here = bays.some((b) => c.dist(b.x, b.z) < 2);
    // Your other car may be standing in this one's place
    if (!here) c.put(other.dist(c.home.x, c.home.z) < 4.5 ? other.home : c.home);
    this.audio.click();
    this.ui.toast(`${c.name} ${here ? 'zaten kulübenin önünde' : 'kulübenin önünde seni bekliyor'}`);
    this.chat.sought = c; // a beam over it for a moment
    this.chat.finding = 12;
    this.save();
  },
  breathe(b) {
    const m = new BreathGame(),
      stop = () => {
        this.activity = null;
        this.leaveSeat(b);
        this.closePanel();
      };
    let wait = 0,
      v;
    this.openPanel(
      () =>
        (v = this.ui.game(
          'Nefes al',
          'Halka büyürken Boşluk tuşunu ya da fareyi basılı tut. Küçülürken bırak. Durmak için Esc.',
        )),
      stop,
    );
    this.activity = (dt, held) => {
      if (!m.done) {
        m.update(dt, held);
        this.trace(-1.6 * dt);
      }
      drawBreath(v.g, m, held);
      if (!m.done) return;
      if (!wait) {
        v.hint(
          m.score > 80
            ? `%${m.score} uyum. İzin silindi.`
            : m.score
              ? `%${m.score} uyum. İzin siliniyor.`
              : 'Yalnızca izledin. O da olur.',
        );
        this.audio.chime();
      }
      if ((wait += dt) > 2) {
        stop();
        this.trace(-20 - m.score * 0.8);
        this.give({ xp: 12 + m.score * 0.28, energy: 8, mood: 8 + m.score * 0.12 });
        this.event('focus');
      }
    };
  },
  /** A real timer. `seat`: what to do at the end when it is not a park bench. */
  focus(b, min, seat = null) {
    const t = new FocusTimer(min),
      stop =
        seat?.stop ??
        (() => {
          this.activity = null;
          document.title = 'Mahalle';
          this.leaveSeat(b);
          this.closePanel();
        });
    let set;
    this.openPanel(() => (set = this.ui.timer(stop)), stop);
    this.activity = () => {
      const r = Math.ceil(t.remaining() / 1000),
        txt = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
      set(txt);
      document.title = `${txt} · Mahalle`;
      if (!t.done()) return;
      stop();
      this.s.focusMinutes += min;
      this.levels(() => addDeed(this.s, 'focus', 'learn'));
      this.trace(-100);
      this.audio.spark();
      this.chat.line('focus');
      this.give({ xp: min * 6, mood: 12, energy: 5, sparks: 1 });
      seat?.won();
      this.event('focus');
    };
  },
};
