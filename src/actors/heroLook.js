import { Humanoid } from './humanoid.js';
import { heroHead, SKIN } from './heroHead.js';

/**
 * How the player's character looks, as chosen on the title screen. The dark-haired man is the original, modelled after the
 * portrait the player chose; the other three are invented. All wear the same backpack and wrist deck; the women have a top of
 * their own colour.
 */
const CLOTHES = { deck: true, pack: true, top: 0x1b1c1f, bottom: 0x353b48, shoes: 0xe9ecee, accent: 0xe8973a };

const FAIR = { fair: true, browTone: '126,92,56' },
  BLUE = ['#2d4a5a', '#6d93a6', '#1f3846'];

const man = (blonde) => {
  if (!blonde) return new Humanoid({ ...CLOTHES, head: heroHead(), skin: SKIN, tee: true });
  const skin = '#e4b196';
  return new Humanoid({ ...CLOTHES, head: heroHead({ ...FAIR, skin, hair: '#a9804b', iris: BLUE, lips: ['#b8736a', '#cb8e82'] }), skin, tee: true });
};

const SLIM = 0.93; // narrower shoulders than the shared body has
/** Kept apart from Ceyda on purpose: ponytail and fringe, a rounder face with freckles and light eyes, hardly any make-up. */
const woman = (blonde) => {
  const skin = blonde ? '#edc0a4' : '#cd9471',
    head = heroHead({
      ...(blonde
        ? { ...FAIR, hair: '#b88f56', tips: '#e3c48e', iris: BLUE }
        : { browTone: '30,19,15', hair: '#1c1210', tips: '#3a251c', iris: ['#343a1e', '#656b3a', '#232a14'] }),
      skin,
      tied: blonde ? 0x2f7f86 : 0xd9503f,
      freckles: blonde ? 1 : 0.8,
      beard: 0,
      brow: 0.6,
      arch: 1.05,
      lash: 4,
      lips: blonde ? ['#c0706a', '#d68f86'] : ['#b0524a', '#cc7568'],
      smile: 1,
      soft: 1.35,
      glam: 0.42,
      shape: [0.93, 0.945, 0.95],
    });
  const top = blonde ? 0xa8453d : 0x2c7a76,
    h = new Humanoid({ ...CLOTHES, top, bottom: 0x2b303b, head, skin, fitted: true, neck: 0.076, scale: 0.96 });
  h.body.scale.x = SLIM;
  head.scale.x /= SLIM;
  return h;
};

/** hero: { woman, blonde }, both true or false. */
export const heroLook = (hero = {}) => (hero.woman ? woman : man)(!!hero.blonde);
