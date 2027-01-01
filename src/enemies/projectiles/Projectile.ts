import type { Combatant } from '../../core/combat/CombatSystem';

/** Algo que voa ou corre pela sala e machuca. */
export interface Projectile extends Combatant {
  readonly kind: 'fireball' | 'shockwave' | 'geyser';
  readonly velocityX: number;
  readonly previous: { x: number; y: number };
  isGone: boolean;
  fixedUpdate(dt: number): void;
}
