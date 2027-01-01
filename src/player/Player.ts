import type { Combatant, CombatSystem, Hit, HitOutcome } from '../core/combat/CombatSystem';
import { bodyRect, type Rect } from '../core/geometry';
import { StateMachine } from '../core/state-machine/StateMachine';
import type { CombatConfig, PlayerConfig } from '../data';
import type { InputManager } from '../input/InputManager';
import type { EventBus } from '../services/EventBus';
import type { Vitals } from '../services/Vitals';
import { PlayerCombat, type Grab, type PlayerAction } from './PlayerCombat';
import { PlayerMotor, type PhysicsBody } from './PlayerMotor';
import { AirAttackState } from './states/AirAttackState';
import { AttackState } from './states/AttackState';
import { DashState } from './states/DashState';
import { DeadState } from './states/DeadState';
import { DimensionalState } from './states/DimensionalState';
import { DoubleJumpState } from './states/DoubleJumpState';
import { ExecuteState } from './states/ExecuteState';
import { FallState } from './states/FallState';
import { GrabState } from './states/GrabState';
import { HealState } from './states/HealState';
import { HurtState } from './states/HurtState';
import { IdleState } from './states/IdleState';
import { JumpState } from './states/JumpState';
import { ParryState } from './states/ParryState';
import { RunState } from './states/RunState';
import { NO_WAIT, type Waits } from './waits';
import type { AbilitySource, PlayerContext, PlayerStateName } from './states/types';

export interface PlayerParts {
  config: PlayerConfig;
  combatConfig: CombatConfig;
  body: PhysicsBody;
  input: InputManager;
  bus: EventBus;
  abilities: AbilitySource;
  vitals: Vitals;
  system: CombatSystem;
}

/** Lógica do jogador. O desenho fica em PlayerView. */
export class Player implements Combatant {
  readonly team = 'player';
  readonly bleeds = true;
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  private readonly motor: PlayerMotor;
  private readonly combat: PlayerCombat;
  private readonly machine: StateMachine<PlayerContext, PlayerStateName>;

  constructor(private readonly parts: PlayerParts) {
    const { config, combatConfig, body, input, bus, abilities, vitals, system } = parts;
    this.motor = new PlayerMotor(config, body);
    this.combat = new PlayerCombat(combatConfig, vitals, system, this, this.motor, config.body, bus);
    system.add(this);
    this.machine = new StateMachine<PlayerContext, PlayerStateName>(
      {
        config,
        input,
        motor: this.motor,
        combat: this.combat,
        bus,
        abilities,
        position: () => ({ x: this.x, y: this.y }),
        timeInState: () => this.machine.elapsed,
      },
      [
        IdleState,
        RunState,
        JumpState,
        DoubleJumpState,
        FallState,
        DashState,
        AttackState,
        AirAttackState,
        DimensionalState,
        ParryState,
        ExecuteState,
        GrabState,
        HealState,
        HurtState,
        DeadState,
      ],
      'idle',
    );
  }

  get x(): number {
    return this.parts.body.x;
  }

  get y(): number {
    return this.parts.body.y;
  }

  get hurtbox(): Rect {
    const { width, height } = this.parts.config.body;
    return bodyRect(this.x, this.y, width, height);
  }

  get state(): PlayerStateName {
    return this.machine.current;
  }

  get action(): PlayerAction | null {
    return this.combat.action;
  }

  get grab(): Readonly<Grab> | null {
    return this.combat.grab;
  }

  /** Espera de cada habilidade, para a barra de baixo. */
  get waits(): Waits {
    const { action, wait } = this.combat;
    const during = (used: boolean) => (used ? wait : NO_WAIT);
    const { time } = this.parts.combatConfig.healing;
    return {
      heal: this.state === 'heal' ? { left: Math.max(0, time - this.machine.elapsed), total: time } : NO_WAIT,
      attack: during(action !== null && action.name !== 'parry' && action.name !== 'dimensional'),
      parry: during(action?.name === 'parry'),
      dash: this.motor.dashWait,
      dimensional: during(action?.name === 'dimensional'),
      grab: this.combat.grabWait,
    };
  }

  get facing(): 1 | -1 {
    return this.motor.facing;
  }

  get onFloor(): boolean {
    return this.motor.onFloor;
  }

  /** Negativo = subindo. */
  get velocityY(): number {
    return this.motor.velocityY;
  }

  get isInvulnerable(): boolean {
    return this.motor.isInvulnerable || this.combat.isInvulnerable;
  }

  fixedUpdate(dt: number): void {
    this.motor.sense(dt);
    this.combat.sense(dt);
    this.machine.update(dt);
    this.motor.apply(dt);
  }

  takeHit({ amount, direction }: Hit): HitOutcome {
    const { player, parry } = this.parts.combatConfig;
    if (this.state === 'dead' || this.isInvulnerable) return 'ignored';
    if (this.combat.isParrying) {
      this.motor.face(direction === 1 ? -1 : 1);
      this.combat.protect(parry.safeTime);
      this.machine.change('idle');
      return 'parried';
    }
    this.parts.vitals.damage(amount);
    this.combat.protect(player.hurtInvulnerability);
    this.motor.push(direction * player.hurtPush.x, player.hurtPush.y);
    this.machine.change(this.parts.vitals.health.isEmpty ? 'dead' : 'hurt');
    return 'damaged';
  }

  /** Espinhos machucam sempre, mesmo no dash. Quem o leva de volta ao chão seguro é a sala. */
  touchSpikes(): void {
    const { combatConfig, vitals, bus } = this.parts;
    if (!vitals.debugInvincible) vitals.damage(combatConfig.spikes.damage);
    this.combat.protect(combatConfig.player.hurtInvulnerability);
    this.motor.push(0, 0);
    bus.emit('player:spiked', { x: this.x, y: this.y });
    this.machine.change(vitals.health.isEmpty ? 'dead' : 'hurt');
  }

  /** O jogador não fica atordoado quando um inimigo defende. */
  onParried(): void {
    this.combat.resetCombo();
  }
}
