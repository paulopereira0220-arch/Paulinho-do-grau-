import { ArtifactPowers } from '../artifacts/ArtifactPowers';
import { BlessingPowers, type Echo } from '../blessings/BlessingPowers';
import type { Combatant, CombatSystem, Hit, HitOutcome } from '../core/combat/CombatSystem';
import { bodyRect, type Rect } from '../core/geometry';
import { StateMachine } from '../core/state-machine/StateMachine';
import {
  swordsConfig,
  type ArtifactId,
  type BlessingId,
  type BowConfig,
  type CombatConfig,
  type PlayerConfig,
  type SwordConfig,
} from '../data';
import type { InputManager } from '../input/InputManager';
import type { EventBus } from '../services/EventBus';
import type { Vitals } from '../services/Vitals';
import { Arrows, type Arrow } from '../weapons/Arrows';
import { Specials, type Strike } from '../weapons/Specials';
import { SwordPowers } from '../weapons/SwordPowers';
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
import { ShootState } from './states/ShootState';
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
  /** Espada na mão. Sem isto, é a inicial. */
  sword?: () => SwordConfig;
  /** Arco que ele leva. Sem isto, nenhum. */
  bow?: () => BowConfig | null;
  /** Está usando este artefato? */
  worn?: (id: ArtifactId) => boolean;
  /** Apaga a vela que o salva da morte. Falso se já estava apagada. */
  snuff?: () => boolean;
  /** Moedas a mais, do arco dourado. */
  loot?: (coins: number) => void;
  /** Tem esta bênção agora? */
  blessed?: (id: BlessingId) => boolean;
  solidAt?: (x: number, y: number) => boolean;
  random?: () => number;
}

/** Lógica do jogador. O desenho fica em PlayerView. */
export class Player implements Combatant {
  readonly team = 'player';
  readonly bleeds = true;
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  private readonly motor: PlayerMotor;
  private readonly combat: PlayerCombat;
  private readonly powers: SwordPowers;
  private readonly specials: Specials;
  private readonly blessings: BlessingPowers;
  private readonly artifacts: ArtifactPowers;
  private readonly quiver: Arrows;
  /** Quem o feriu por último: tipo de inimigo ou "spikes". */
  lastFoe: string | null = null;
  private readonly machine: StateMachine<PlayerContext, PlayerStateName>;

  constructor(private readonly parts: PlayerParts) {
    const { config, combatConfig, body, input, bus, abilities, vitals, system } = parts;
    this.motor = new PlayerMotor(config, body, () => this.artifacts.dashPace);
    const {
      sword = () => swordsConfig[0]!,
      solidAt = (_x, y) => y >= 0,
      blessed = () => false,
      random = Math.random,
      bow = () => null,
      worn = () => false,
      snuff = () => false,
      loot = () => undefined,
    } = parts;
    this.powers = new SwordPowers(sword, this, system, vitals, bus, random);
    this.specials = new Specials(system, bus, solidAt, random);
    this.blessings = new BlessingPowers(blessed, this, system, vitals, bus, solidAt);
    this.artifacts = new ArtifactPowers(worn, snuff, this, system, vitals, bus);
    this.quiver = new Arrows(system, bus, solidAt, random, { heal: (amount) => vitals.heal(amount), loot });
    this.combat = new PlayerCombat(
      combatConfig,
      vitals,
      system,
      this,
      this.motor,
      config.body,
      bus,
      sword,
      this.powers,
      this.specials,
      this.blessings,
      this.artifacts,
      bow,
      this.quiver,
    );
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
        ShootState,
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
      attack: during(action !== null && !['parry', 'dimensional', 'shoot'].includes(action.name)),
      parry: during(action?.name === 'parry'),
      dash: this.motor.dashWait,
      dimensional: during(action?.name === 'dimensional'),
      grab: this.combat.grabWait,
      shoot: this.combat.shotWait,
    };
  }

  get sword(): SwordConfig {
    return this.combat.sword();
  }

  get bow(): BowConfig | null {
    return this.parts.bow?.() ?? null;
  }

  /** Para onde o arco aponta, em radianos: negativo sobe. */
  get aim(): number {
    return this.combat.aim;
  }

  /** Flechas na sala. */
  get arrows(): readonly Arrow[] {
    return this.quiver.active;
  }

  /** Pedaços do golpe especial que ainda estão na sala. */
  get strikes(): readonly Strike[] {
    return this.specials.strikes;
  }

  /** O que as bênçãos deixaram na sala. */
  get echoes(): readonly Echo[] {
    return this.blessings.echoes;
  }

  get damageScale(): number {
    return this.blessings.damageScale;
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
    if (this.state !== 'dead') this.powers.fixedUpdate(dt);
    this.blessings.fixedUpdate(dt, this.state === 'dash', this.facing);
    this.quiver.fixedUpdate(dt, this);
    this.specials.fixedUpdate(dt, this, (target, amount) => this.powers.touch(target, amount));
  }

  destroy(): void {
    this.powers.destroy();
    this.artifacts.destroy();
  }

  takeHit({ amount, direction, from }: Hit): HitOutcome {
    const { player, parry } = this.parts.combatConfig;
    if (this.state === 'dead' || this.isInvulnerable) return 'ignored';
    if (this.combat.isParrying) {
      this.motor.face(direction === 1 ? -1 : 1);
      this.combat.protect(parry.safeTime);
      this.machine.change('idle');
      this.blessings.onParry();
      return 'parried';
    }
    this.lastFoe = from ?? null;
    this.artifacts.suffer(Math.max(1, Math.round(amount * this.powers.damageTaken)));
    this.combat.protect(player.hurtInvulnerability);
    this.motor.push(direction * player.hurtPush.x, player.hurtPush.y);
    this.machine.change(this.parts.vitals.health.isEmpty ? 'dead' : 'hurt');
    if (!this.parts.vitals.health.isEmpty) this.artifacts.onHurt();
    return 'damaged';
  }

  /** Arrastado para este lado, rente ao chão. */
  yank(speed: number): void {
    this.motor.push(speed, this.parts.combatConfig.player.hurtPush.y * 0.6);
  }

  /** Espinhos machucam sempre, mesmo no dash. Quem o leva de volta ao chão seguro é a sala. */
  touchSpikes(): void {
    const { combatConfig, vitals, bus } = this.parts;
    this.lastFoe = 'spikes';
    if (!vitals.debugInvincible) this.artifacts.suffer(combatConfig.spikes.damage);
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
