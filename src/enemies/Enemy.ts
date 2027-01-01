import type { Combatant, CombatSystem } from '../core/combat/CombatSystem';
import type { EventBus } from '../services/EventBus';

/** O que a sala precisa saber de qualquer inimigo. */
export interface Enemy extends Combatant {
  fixedUpdate(dt: number): void;
}

/** Só o desenho de um inimigo. */
export interface EnemyView {
  render(dt: number): void;
  destroy(): void;
}

/** O que todo inimigo recebe ao nascer. */
export interface EnemyParts {
  system: CombatSystem;
  bus: EventBus;
  player: Combatant;
  x: number;
  y: number;
}
