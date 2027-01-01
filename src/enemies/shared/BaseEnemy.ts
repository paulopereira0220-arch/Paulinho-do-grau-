import { AttackTimeline, type AttackPhase } from '../../core/combat/AttackTimeline';
import { attackArea, type Hit, type HitOutcome, type HitStrength, type Swing } from '../../core/combat/CombatSystem';
import { Health } from '../../core/components/Health';
import { Posture } from '../../core/components/Posture';
import { bodyRect, type Rect } from '../../core/geometry';
import type { AttackConfig, EnemyConfig } from '../../data';
import type { Enemy, EnemyParts } from '../Enemy';
import { EnemyMotor } from './EnemyMotor';
import type { SharedStateName } from './types';

/** O que se usa da máquina de estados, sem precisar saber de qual inimigo ela é. */
interface Machine<Name extends string> {
  readonly current: Name;
  readonly elapsed: number;
  update(dt: number): void;
  change(name: Name): void;
}

/** O que todo inimigo que anda e luta tem em comum. Cada tipo acrescenta os seus estados e golpes. */
export abstract class BaseEnemy<Config extends EnemyConfig, Name extends string> implements Enemy {
  readonly team = 'enemy';
  readonly bleeds = true;
  readonly health: Health;
  readonly posture: Posture;
  readonly motor: EnemyMotor;
  facing: 1 | -1 = -1;
  hitCount = 0;
  lastHitDirection: 1 | -1 = 1;
  isGone = false;
  previous: { x: number; y: number };
  /** Segundos até poder atacar de novo. */
  rest = 0;
  protected abstract readonly machine: Machine<Name | SharedStateName>;
  private timeline: AttackTimeline | null = null;
  private swing: Swing | null = null;
  private counterOpen = false;
  private stunLeft = 0;

  constructor(
    readonly config: Config,
    readonly parts: EnemyParts,
  ) {
    const { width, height } = config.body;
    this.health = new Health(config.maxHealth);
    this.posture = new Posture(config.maxPosture, config.postureRecovery, config.postureDelay);
    this.motor = new EnemyMotor(parts.createBody(parts.x, parts.y, width, height), config.gravity);
    this.previous = { x: parts.x, y: parts.y };
    this.takeRest();
    parts.system.add(this);
  }

  get x(): number {
    return this.motor.body.x;
  }

  get y(): number {
    return this.motor.body.y;
  }

  get state(): Name | SharedStateName {
    return this.machine.current;
  }

  get attackPhase(): AttackPhase | null {
    return this.timeline?.phase ?? null;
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

  get isAirborne(): boolean {
    return !this.motor.onFloor;
  }

  get playerDx(): number {
    return this.parts.player.x - this.x;
  }

  get playerDistance(): number {
    return Math.abs(this.playerDx);
  }

  /** Nenhum inimigo ataca de fora da tela. */
  get isOnScreen(): boolean {
    return this.parts.sees(this.x, this.y - this.config.body.height / 2);
  }

  timeInState(): number {
    return this.machine.elapsed;
  }

  fixedUpdate(dt: number): void {
    this.previous = { x: this.x, y: this.y };
    this.rest = Math.max(0, this.rest - dt);
    this.posture.update(dt);
    this.machine.update(dt);
    if (this.state !== 'stunned') this.counterOpen = false;
    this.motor.apply(dt);
  }

  takeHit(hit: Hit): HitOutcome {
    if (this.health.isEmpty) return 'ignored';
    if (this.blocks(hit)) return 'blocked';
    this.hitCount++;
    this.lastHitDirection = hit.direction;
    this.counterOpen = false;
    this.health.damage(hit.amount);
    this.motor.velocityX = hit.direction * this.config.push * (hit.strength === 'light' ? 1 : 1.8);
    if (this.health.isEmpty) this.die();
    else if (hit.strength === 'execution') {
      this.recoverPosture();
      this.force('hurt');
    } else if (this.posture.damage(hit.posture)) {
      this.force('broken');
      this.parts.bus.emit('combat:posture-broken', { x: this.x, y: this.y - this.config.body.height });
    } else if (this.state !== 'broken' && this.state !== 'stunned' && this.flinches) this.force('hurt');
    return 'damaged';
  }

  onParried(): void {
    this.stun(this.config.parriedTime, true);
  }

  stun(seconds: number, open = false): void {
    this.stunLeft = seconds;
    this.force('stunned');
    this.counterOpen = open;
  }

  countStun(dt: number): boolean {
    this.stunLeft -= dt;
    return this.stunLeft <= 0;
  }

  facePlayer(): void {
    if (this.playerDx !== 0) this.facing = this.playerDx < 0 ? -1 : 1;
  }

  brake(dt: number): void {
    this.motor.walk(0, dt, 420);
  }

  recoverPosture(): void {
    this.posture.refill();
  }

  takeRest(): void {
    const { min, max } = this.config.rest;
    this.rest = min + (max - min) * this.parts.random();
  }

  vanish(): void {
    this.isGone = true;
    this.parts.system.remove(this);
  }

  /** Começa um golpe. `windup` troca a preparação, para o segundo golpe de uma sequência. */
  beginAttack(attack: AttackConfig, strength: HitStrength = 'light', windup = attack.windup): void {
    this.timeline = new AttackTimeline({ ...attack, windup });
    this.swing = { attacker: this, attack, strength, critical: false, direction: this.facing, struck: new Set() };
  }

  /** Avança o golpe. Devolve true no passo em que ele sai. */
  advanceAttack(dt: number): boolean {
    if (!this.timeline) return false;
    const before = this.timeline.phase;
    this.timeline.advance(dt);
    return before === 'windup' && this.timeline.phase === 'active';
  }

  get isAttackDone(): boolean {
    return this.timeline?.isDone ?? true;
  }

  /** Machuca quem estiver na frente. Devolve true se acertou agora. */
  strike(): boolean {
    if (!this.swing) return false;
    const area = attackArea(this.swing.attack, this.x, this.y, this.config.body.width, this.facing);
    return this.parts.system.strike(this.swing, area) > 0;
  }

  /** Acerta os dois lados. Quem já foi atingido não apanha de novo. */
  strikeAround(): boolean {
    const { facing } = this;
    let hit = false;
    for (const side of [facing, -facing] as (1 | -1)[]) {
      this.facing = side;
      hit = this.strike() || hit;
    }
    this.facing = facing;
    return hit;
  }

  endAttack(): void {
    this.timeline = null;
    this.swing = null;
  }

  /** Há chão logo à frente naquele lado? E o caminho está livre de parede? */
  canWalk(direction: -1 | 1): boolean {
    const front = this.x + direction * (this.config.body.width / 2 + 5);
    return this.parts.solidAt(front, this.y + 4) && !this.parts.solidAt(front, this.y - 8);
  }

  protected blocks(_hit: Hit): boolean {
    return false;
  }

  /** Golpes comuns interrompem o que ele está fazendo? */
  protected get flinches(): boolean {
    return true;
  }

  protected onDeath(): void {}

  protected force(name: SharedStateName): void {
    this.machine.change(name);
  }

  private die(): void {
    this.force('dying');
    this.onDeath();
    const { body, gore, ashes } = this.config;
    this.parts.bus.emit('enemy:died', {
      x: this.x,
      y: this.y - body.height / 2,
      direction: this.lastHitDirection,
      gore,
      ashes,
    });
  }
}
