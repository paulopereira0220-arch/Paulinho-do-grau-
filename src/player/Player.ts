import { StateMachine } from '../core/state-machine/StateMachine';
import type { PlayerConfig } from '../data';
import type { InputManager } from '../input/InputManager';
import type { EventBus } from '../services/EventBus';
import { PlayerMotor, type PhysicsBody } from './PlayerMotor';
import { FallState } from './states/FallState';
import { IdleState } from './states/IdleState';
import { JumpState } from './states/JumpState';
import { RunState } from './states/RunState';
import type { PlayerContext, PlayerStateName } from './states/types';

/** Lógica do jogador. O desenho fica em PlayerView. */
export class Player {
  private readonly motor: PlayerMotor;
  private readonly machine: StateMachine<PlayerContext, PlayerStateName>;

  constructor(config: PlayerConfig, body: PhysicsBody, input: InputManager, bus: EventBus) {
    this.motor = new PlayerMotor(config, body);
    this.machine = new StateMachine(
      { input, motor: this.motor, bus },
      [IdleState, RunState, JumpState, FallState],
      'idle',
    );
  }

  get state(): PlayerStateName {
    return this.machine.current;
  }

  get facing(): 1 | -1 {
    return this.motor.facing;
  }

  fixedUpdate(dt: number): void {
    this.machine.update(dt);
    this.motor.apply(dt);
  }
}
