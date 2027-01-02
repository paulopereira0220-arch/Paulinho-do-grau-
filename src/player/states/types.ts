import type { AbilityId } from '../../abilities/abilities';
import type { State } from '../../core/state-machine/StateMachine';
import type { PlayerConfig } from '../../data';
import type { InputManager } from '../../input/InputManager';
import type { EventBus } from '../../services/EventBus';
import type { PlayerCombat } from '../PlayerCombat';
import type { PlayerMotor } from '../PlayerMotor';

export type PlayerStateName =
  | 'idle'
  | 'run'
  | 'jump'
  | 'doubleJump'
  | 'fall'
  | 'dash'
  | 'attack'
  | 'airAttack'
  | 'dimensional'
  | 'parry'
  | 'execute'
  | 'grab'
  | 'shoot'
  | 'heal'
  | 'hurt'
  | 'dead';

/** Só o que o jogador precisa saber do progresso. */
export interface AbilitySource {
  hasAbility(id: AbilityId): boolean;
}

export interface PlayerContext {
  readonly config: PlayerConfig;
  readonly input: InputManager;
  readonly motor: PlayerMotor;
  readonly combat: PlayerCombat;
  readonly bus: EventBus;
  readonly abilities: AbilitySource;
  /** Posição dos pés. */
  position(): { x: number; y: number };
  /** Segundos no estado atual. */
  timeInState(): number;
}

export type PlayerState = State<PlayerContext, PlayerStateName>;
