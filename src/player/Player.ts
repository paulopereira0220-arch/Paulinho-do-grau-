import { StateMachine } from '../core/state-machine/StateMachine';
import type { PlayerConfig } from '../data';
import type { InputManager } from '../input/InputManager';
import type { EventBus } from '../services/EventBus';
import { PlayerMotor, type PhysicsBody } from './PlayerMotor';
import { DashState } from './states/DashState';
import { DoubleJumpState } from './states/DoubleJumpState';
import { FallState } from './states/FallState';
import { IdleState } from './states/IdleState';
import { JumpState } from './states/JumpState';
import { RunState } from './states/RunState';
import type { AbilitySource, PlayerContext, PlayerStateName } from './states/types';

/** Lógica do jogador. O desenho fica em PlayerView. */
export class Player {
  private readonly motor: PlayerMotor;
  private readonly machine: StateMachine<PlayerContext, PlayerStateName>;

  constructor(config: PlayerConfig, body: PhysicsBody, input: InputManager, bus: EventBus, abilities: AbilitySource) {
    this.motor = new PlayerMotor(config, body);
    this.machine = new StateMachine(
      { config, input, motor: this.motor, bus, abilities },
      [IdleState, RunState, JumpState, DoubleJumpState, FallState, DashState],
      'idle',
    );
  }

  get state(): PlayerStateName {
    return this.machine.current;
  }

  get facing(): 1 | -1 {
    return this.motor.facing;
  }

  get velocityY(): number {
    return this.motor.velocityY;
  }

  get isInvulnerable(): boolean {
    return this.motor.isInvulnerable;
  }

  fixedUpdate(dt: number): void {
    this.motor.sense(dt);
    this.machine.update(dt);
    this.motor.apply(dt);
  }
}
