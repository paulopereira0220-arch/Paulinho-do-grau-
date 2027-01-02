import type { Bone } from '../enemies/widow/widowArt';

/** Como cada osso do Paulinho cai quando o esqueleto desmonta. */
export const COLLAPSE: readonly { at: number; bone: Bone; vx: number; vy: number }[] = [
  { at: 0, bone: 'farArm', vx: -40, vy: -60 },
  { at: 0.05, bone: 'nearArm', vx: 70, vy: -50 },
  { at: 0.1, bone: 'ribs', vx: 12, vy: -30 },
  { at: 0.12, bone: 'skull', vx: 46, vy: -170 },
  { at: 0.16, bone: 'pelvis', vx: -14, vy: -20 },
  { at: 0.2, bone: 'nearLeg', vx: 34, vy: -30 },
  { at: 0.22, bone: 'farLeg', vx: -30, vy: -30 },
];
