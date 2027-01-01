import { AttackTimeline, type AttackPhase } from '../../core/combat/AttackTimeline';
import { attackArea, type Combatant, type Hit, type HitOutcome, type Swing } from '../../core/combat/CombatSystem';
import { Health } from '../../core/components/Health';
import { Posture } from '../../core/components/Posture';
import { bodyRect, type Rect } from '../../core/geometry';
import { StateMachine } from '../../core/state-machine/StateMachine';
import type { TrainingDummyConfig } from '../../data';
import type { Enemy, EnemyParts } from '../Enemy';
import { AttackState } from './states/AttackState';
import { BrokenState } from './states/BrokenState';
import { FallenState } from './states/FallenState';
import { IdleState } from './states/IdleState';
import { StunnedState } from './states/StunnedState';
import type { DummyContext, DummyStateName } from './states/types';

/** Boneco de treino: aguenta pancada, mostra a postura e se remonta. */
export class TrainingDummy implements Enemy {
  readonly team = 'enemy';
  readonly bleeds = false;
  readonly x: number;
  readonly y: number;
  readonly isGone = false;
  readonly previous: { x: number; y: number };
  readonly health: Health;
  readonly posture: Posture;
  facing: 1 | -1 = -1;
  /** Conta os golpes recebidos, para o desenho saber quando balançar. */
  hitCount = 0;
  lastHitDirection: 1 | -1 = 1;
  private readonly context: DummyContext;
  private readonly machine: StateMachine<DummyContext, DummyStateName>;
  private counterOpen = false;
  private calm = 0;
  private swing: Swing | null = null;

  constructor(
    private readonly config: TrainingDummyConfig,
    private readonly parts: EnemyParts,
    attacks: boolean,
  ) {
    this.x = parts.x;
    this.y = parts.y;
    this.previous = { x: parts.x, y: parts.y };
    this.health = new Health(config.maxHealth);
    this.posture = new Posture(config.maxPosture, config.postureRecovery, config.postureDelay);
    this.context = {
      config,
      attacks,
      timeline: null,
      nearTime: 0,
      timeInState: () => this.machine.elapsed,
      playerDistance: () => Math.abs(parts.player.x - this.x),
      facePlayer: () => (this.facing = parts.player.x < this.x ? -1 : 1),
      startSwing: () => this.startSwing(),
      strike: () => this.strike(),
      recoverPosture: () => this.posture.refill(),
      rebuild: () => {
        this.health.refill();
        this.posture.refill();
      },
    };
    this.machine = new StateMachine<DummyContext, DummyStateName>(
      this.context,
      [IdleState, AttackState, StunnedState, BrokenState, FallenState],
      'idle',
    );
    parts.system.add(this);
  }

  get state(): DummyStateName {
    return this.machine.current;
  }

  get attackPhase(): AttackPhase | null {
    return this.context.timeline?.phase ?? null;
  }

  get hurtbox(): Rect {
    return bodyRect(this.x, this.y, this.config.body.width, this.config.body.height);
  }

  get isCounterOpen(): boolean {
    return this.counterOpen;
  }

  get isExecutable(): boolean {
    return this.state === 'broken';
  }

  fixedUpdate(dt: number): void {
    this.calm += dt;
    this.posture.update(dt);
    if (this.calm >= this.config.healDelay && this.state === 'idle') this.health.refill();
    this.machine.update(dt);
    if (this.state !== 'stunned') this.counterOpen = false;
  }

  takeHit({ amount, posture, direction, strength }: Hit): HitOutcome {
    if (this.state === 'fallen') return 'ignored';
    this.calm = 0;
    this.hitCount++;
    this.lastHitDirection = direction;
    this.counterOpen = false;
    this.health.damage(amount);
    if (this.health.isEmpty) {
      this.machine.change('fallen');
      this.parts.bus.emit('enemy:died', {
        x: this.x,
        y: this.y - this.config.body.height / 2,
        direction,
        gore: 0,
        ashes: 0,
        coins: 0,
      });
    } else if (strength === 'execution') {
      this.machine.change('idle');
    } else if (this.posture.damage(posture)) {
      this.machine.change('broken');
      this.parts.bus.emit('combat:posture-broken', { x: this.x, y: this.y - this.config.body.height });
    }
    return 'damaged';
  }

  onParried(): void {
    this.machine.change('stunned');
    this.counterOpen = true;
  }

  private startSwing(): void {
    this.context.timeline = new AttackTimeline(this.config.attack);
    this.swing = {
      attacker: this as Combatant,
      attack: this.config.attack,
      strength: 'light',
      critical: false,
      direction: this.facing,
      struck: new Set(),
    };
  }

  private strike(): void {
    if (!this.swing) return;
    const area = attackArea(this.config.attack, this.x, this.y, this.config.body.width, this.facing);
    this.parts.system.strike(this.swing, area);
  }
}
