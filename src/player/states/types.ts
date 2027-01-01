import type { State } from '../../core/state-machine/StateMachine';
import type { InputManager } from '../../input/InputManager';
import type { EventBus } from '../../services/EventBus';
import type { PlayerMotor } from '../PlayerMotor';

export type PlayerStateName = 'idle' | 'run' | 'jump' | 'fall';

export interface PlayerContext {
  readonly input: InputManager;
  readonly motor: PlayerMotor;
  readonly bus: EventBus;
}

export type PlayerState = State<PlayerContext, PlayerStateName>;
