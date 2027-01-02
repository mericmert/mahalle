import { treat, bite, handOf, savedHands, MODELS } from './treats.js';
import { build } from '../actors/treats.js';
import { buildPhone } from '../actors/phone.js';

const ease = (k) => {
    k = Math.max(0, Math.min(1, k));
    return k * k * (3 - 2 * k);
  },
  RAISE = 0.32, // seconds to get the phone out
  lc = (s) => s.charAt(0).toLocaleLowerCase('tr') + s.slice(1);
/**
 * What the player is holding, and the act of drinking or eating it. Runs on top of the director.
 * The phone stays in a pocket and comes out while something is being hacked (d.onPhone), while the café's app is open (`app`)
 * or for a moment after `glance`.
 */
export class Hands {
  constructor(d) {
    this.d = d;
    this.t = 0;
    this.act = null;
    this.items = { R: null, L: null };
    this.phone = buildPhone();
    this.side = null; // the hand with the phone in it; whatever that hand had is back when the phone is away
    this.look = this.up = 0;
    this.app = false;
    d.s.hands = savedHands(d.s.hands);
    for (const k of ['R', 'L']) if (d.s.hands[k]) this.show(k);
  }
  get busy() {
    return !!this.act;
  }
  show(k) {
    const t = this.d.s.hands[k],
      it = (this.items[k] = t && build(t.model, t.tone));
    if (it) {
      it.level = t.left / t.of;
      it.set(it.level);
    }
    if (this.act?.k === k) this.stop();
    if (this.side === k) this.up = 0;
    this.side = this.side === k ? null : this.side;
    this.d.p.h.take(k, it);
    if (k === 'L') this.d.p.stow(!!it);
  }
  /** Take the phone out for a moment: a quick tool was used. */
  glance() {
    this.look = 1.1;
  }
  pocket() {
    const k = this.side;
    this.side = null;
    this.up = this.look = 0;
    this.d.p.h.take(k, this.items[k]);
    if (k === 'L') this.d.p.stow(!!this.items.L);
  }
  call(dt) {
    const d = this.d,
      H = d.s.hands;
    this.look = Math.max(0, this.look - dt);
    const hacking = !!d.activity && d.activity === d.onPhone,
      out = (hacking || this.app || (this.look > 0 && !this.act)) && !d.p.aboard;
    if (out) this.phone.show(this.app ? 'cafe' : 'hack');
    this.phone.work = hacking && out; // the camera comes round (followCamera.js)
    if (out && !this.side) {
      // the left hand, unless only that one is taken
      const k = (this.side = this.act ? (this.act.k === 'L' ? 'R' : 'L') : H.L && !H.R ? 'R' : 'L');
      d.p.h.take(k, this.phone);
      if (k === 'L') d.p.stow(true);
    }
    if (!this.side) return;
    this.up = Math.max(0, Math.min(1, this.up + (out ? dt : -dt) / RAISE));
    this.phone.hold = ease(this.up);
    if (!this.up || d.p.aboard) this.pocket();
  }
  /** Put a new drink or snack in the hand it belongs to. */
  take(t) {
    const d = this.d,
      k = handOf(t),
      old = d.s.hands[k];
    if (old) d.ui.toast(`Yarım ${lc(old.name)} tezgâhta kaldı`);
    d.s.hands[k] = t;
    this.show(k);
    d.ui.toast(`${t.name} elinde. ${k === 'R' ? 'İçmek' : 'Yemek'} için X’e bas.`, true);
  }
  /** X: a sip, a bite, or one after the other when both hands are full. */
  any() {
    const H = this.d.s.hands;
    if (this.act) return;
    const k = H.R && H.L ? (this.last === 'R' ? 'L' : 'R') : H.L ? 'L' : 'R';
    this.last = k;
    this.use(k);
  }
  use(k) {
    const d = this.d,
      t = d.s.hands[k];
    if (this.act) return;
    if (!t)
      return d.ui.toast(
        k === 'R' ? 'Elin boş. Kaffee Schütz’den bir şey al.' : 'Elinde yiyecek yok. Simitçiye ya da Kaffee Schütz’e uğra.',
      );
    if (d.p.aboard) return d.ui.toast(d.p.driving ? 'Önce arabadan in' : 'Önce scooter’dan in');
    if (this.side) this.pocket();
    const blow = t.heat > 0 ? 0.9 : 0;
    this.act = { k, treat: t, t: 0, blow, up: 0.42, at: k === 'R' ? 0.75 : 0.34, down: 0.45, from: t.left / t.of, fed: false };
    if (blow) d.audio.blow(0.4);
    d.p.sneak = d.p.sneak && !blow;
  }
  stop() {
    const it = this.act && this.items[this.act.k];
    if (it) it.k = it.sip = 0;
    this.act = null;
    this.d.p.h.nod = 0;
  }
  update(dt) {
    this.t += dt;
    this.call(dt);
    const d = this.d,
      H = d.s.hands;
    for (const k of ['R', 'L']) {
      const t = H[k];
      if (!t) continue;
      t.heat = Math.max(0, t.heat - dt);
      this.items[k].fog(this.t, Math.min(1, 0.25 + t.heat / 15));
    }
    const a = this.act;
    if (!a) return;
    if (d.p.aboard) return this.stop();
    const it = this.items[a.k],
      t = a.treat,
      drink = a.k === 'R';
    a.t += dt;
    // Hot drinks stop short of the lips and get blown on first.
    const near = a.blow ? 0.8 * ease(a.t / a.up) + 0.2 * ease((a.t - a.up - a.blow + 0.15) / 0.25) : ease(a.t / a.up),
      s0 = a.up + a.blow,
      s1 = s0 + a.at,
      out = ease((a.t - s1) / a.down),
      p = (a.t - s0) / a.at;
    it.k = near * (1 - out);
    it.sip = Math.max(0, Math.min(1, p * 2.5)) * (1 - out);
    it.level = a.from;
    const next = (Math.round(a.from * t.of) - 1) / t.of;
    d.p.h.nod = drink ? (it.straw ? 0.14 * it.k : -0.24 * it.sip) : 0.12 * it.k;
    if (a.t >= s0 && !a.heard) {
      a.heard = true;
      drink ? d.audio.sip(it.straw, a.at) : d.audio.crunch(t.model === 'cheesecake' ? 0.35 : 1);
    }
    if (drink && p > 0 && p < 1.1) it.set(a.from + (next - a.from) * ease(p));
    if (p >= (drink ? 1 : 0.5) && !a.fed) {
      a.fed = true;
      if (!drink) it.set(next);
      else d.audio.gulp();
      const r = bite(t);
      a.done = r.done;
      d.give(r);
      if (r.done) {
        H[a.k] = null;
        d.s.treats++;
      }
      d.save();
    }
    if (!drink) {
      const c = a.t - s1;
      if (c > 0.3 && !a.chew) {
        a.chew = true;
        d.audio.crunch(0.3);
      }
    }
    if (out >= 1) {
      const done = a.done;
      this.stop();
      if (done) {
        this.show(a.k);
        drink ? d.audio.clink(t.model === 'paper') : 0;
        if (drink && d.desk.chair) d.service.put(d.desk.chair, t.model); // the empty cup, until a worker asks for it
        d.ui.toast(drink ? `${t.name} bitti` : `${t.name} bitti. Afiyet olsun.`);
      }
    }
  }
  /** One of each material, held only while the game prepares itself, so nothing stutters at the first order. */
  warm(draw) {
    const h = this.d.p.h,
      was = { ...this.items };
    for (const [r, l] of [
      ['tea', 'simit'],
      ['ice', 'cheesecake'],
      ['mug', 'kruvasan'],
    ]) {
      h.take('R', build(r));
      h.take('L', build(l));
      h.R.item.fog(0.4, 1);
      draw();
    }
    this.phone.hold = 1;
    h.take('L', this.phone);
    h.animate(0, 0);
    for (const page of ['cafe', 'hack']) {
      this.phone.show(page);
      draw();
    }
    this.phone.hold = 0;
    h.take('R', was.R);
    h.take('L', was.L);
  }
}
export { treat, MODELS };
