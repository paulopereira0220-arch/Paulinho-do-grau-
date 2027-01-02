import type { Combatant } from '../../core/combat/CombatSystem';

/** Tiros em linha reta: a regra é a mesma, mudam os números e o desenho. */
export type ShotLook = 'fireball' | 'skull' | 'acid' | 'fly' | 'gore';
export type DropLook = 'acid' | 'blood';
export type GeyserLook = 'blood' | 'acid' | 'gold';

/** Algo que voa ou corre pela sala e machuca. */
export interface Projectile extends Combatant {
  readonly isShot: true;
  readonly kind: ShotLook | 'shockwave' | 'geyser' | 'puddle' | 'drop';
  readonly velocityX: number;
  readonly velocityY?: number;
  readonly previous: { x: number; y: number };
  isGone: boolean;
  fixedUpdate(dt: number): void;
}
