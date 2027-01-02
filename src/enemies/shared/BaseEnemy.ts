import { Afflictions, type Affliction } from '../../core/combat/Afflictions';
import { AttackTimeline, type AttackPhase } from '../../core/combat/AttackTimeline';
import {
  attackArea,
  type Captive,
  type Combatant,
  type Hit,
  type HitOutcome,
  type HitStrength,
  type Swing,
} from '../../core/combat/CombatSystem';
import { UPRIGHT, type GrabShape } from '../../core/combat/grabScript';
import { Health } from '../../core/components/Health';
import { Posture } from '../../core/components/Posture';
import { bodyRect, type Rect } from '../../core/geometry';
import type { AttackConfig, EnemyConfig } from '../../data';
import type { Enemy, EnemyParts } from '../Enemy';
import { EnemyMotor } from './EnemyMotor';
import type { SharedStateName } from './types';

/** Altura máxima de quem voa para a mão alcançar. */
const GRAB_HEIGHT = 70;
const HOLD_SPEED = 260;

/** O que se usa da máquina de estados, sem precisar saber de qual inimigo ela é. */
interface Machine<Name extends string> {
  readonly current: Name;
  readonly elapsed: number;
  update(dt: number): void;
  change(name: Name): void;
}

/** O que todo inimigo que anda e luta tem em comum. Cada tipo acrescenta os seus estados e golpes. */
export abstract class BaseEnemy<Config extends EnemyConfig, Name extends string> implements Enemy, Captive {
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
  /** Fogo, veneno e frio das espadas. */
  readonly afflictions = new Afflictions();
  /** Onde o Paulinho o segura. */
  private held: { x: number; floor: number } | null = null;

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

  get breed(): string | undefined {
    return this.parts.kind;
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

  /** Como o corpo se mexe na cena do agarrão. */
  get grabShape(): GrabShape {
    return UPRIGHT;
  }

  /** De 0 a 1 dentro da parte atual do golpe. */
  get attackProgress(): number {
    return this.timeline?.phaseProgress ?? 0;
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
    this.ache(dt);
    // Com frio, o tempo dele passa mais devagar. Preso na mão do Paulinho, não.
    const { pace } = this.motor;
    this.rest = Math.max(0, this.rest - dt * pace);
    this.posture.update(dt);
    this.machine.update(dt * pace);
    if (this.state !== 'stunned') this.counterOpen = false;
    this.motor.apply(dt);
  }

  takeHit(hit: Hit): HitOutcome {
    if (this.health.isEmpty) return 'ignored';
    if (this.blocks(hit)) return 'blocked';
    this.hitCount++;
    this.lastHitDirection = hit.direction;
    if (!hit.plain) this.counterOpen = false;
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

  get isDefeated(): boolean {
    return this.health.isEmpty;
  }

  afflict(affliction: Affliction): void {
    if (this.health.isEmpty) return;
    const { kind, amount } = affliction;
    // Chefes sentem só metade do frio.
    this.afflictions.add(kind === 'chill' && !this.isMinor ? { ...affliction, amount: (1 + amount) / 2 } : affliction);
  }

  /** Raízes e gelo prendem os inimigos comuns. */
  root(seconds: number): void {
    if (this.isMinor && !this.health.isEmpty && this.state !== 'broken' && this.state !== 'grabbed') this.stun(seconds);
  }

  shove(force: number): void {
    this.motor.velocityX *= force;
  }

  /** Dano que não interrompe o que ele está fazendo. */
  private ache(dt: number): void {
    if (this.health.isEmpty || this.state === 'grabbed') this.afflictions.clear();
    for (const { kind, damage } of this.afflictions.update(dt)) {
      if (this.health.isEmpty) break;
      this.health.damage(damage);
      const { height } = this.config.body;
      this.parts.bus.emit('combat:ache', { x: this.x, y: this.y - height * 0.7, amount: damage, kind });
      if (this.health.isEmpty) this.die();
    }
    this.motor.pace = this.afflictions.pace;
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

  /** Segundos desde que foi agarrado. */
  get grabTime(): number | null {
    return this.state === 'grabbed' ? this.timeInState() : null;
  }

  canBeGrabbed(floor: number): boolean {
    const height = floor - this.y;
    if (this.health.isEmpty || this.state === 'grabbed' || height < -6 || height > GRAB_HEIGHT) return false;
    return this.standsAt(this.x, floor);
  }

  hold(x: number, floor: number): void {
    this.held = { x, floor };
    this.facing = x < this.parts.player.x ? 1 : -1;
    this.motor.launch(0, 0);
    this.force('grabbed');
  }

  canStand(x: number): boolean {
    return this.held !== null && this.standsAt(x, this.held.floor);
  }

  finish(direction: 1 | -1): void {
    this.takeHit({ amount: this.health.current, posture: 0, critical: false, strength: 'execution', direction });
    this.motor.velocityX = 0;
  }

  /** Recua ou chega perto até o lugar certo, sem sair do chão nem entrar na parede. */
  walkToHold(dt: number): void {
    const gap = (this.held?.x ?? this.x) - this.x;
    const side = Math.sign(gap);
    const free = Math.abs(gap) > 1 && this.canStand(this.x + side * (this.config.body.width / 2 + 2));
    this.motor.velocityX = free ? side * Math.min(HOLD_SPEED, Math.abs(gap) / dt) : 0;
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
    this.swing = {
      attacker: this,
      attack,
      strength,
      critical: false,
      direction: this.facing,
      struck: new Set(),
      onDamaged: (target) => this.afterHit(target),
    };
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

  /** Machuca quem estiver na frente, ou em `place`. Devolve true se acertou agora. */
  strike(place?: Rect): boolean {
    if (!this.swing) return false;
    const area = place ?? attackArea(this.swing.attack, this.x, this.y, this.config.body.width, this.facing);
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

  /** Linha livre até o Paulinho, saindo desta altura do corpo? */
  hasSight(fromHeight: number): boolean {
    const { player, solidAt } = this.parts;
    const [fromX, fromY] = [this.x, this.y + fromHeight];
    const [dx, dy] = [player.x - fromX, player.y - 20 - fromY];
    const steps = Math.ceil(Math.hypot(dx, dy) / 8);
    for (let i = 1; i < steps; i++) if (solidAt(fromX + (dx * i) / steps, fromY + (dy * i) / steps)) return false;
    return true;
  }

  /** Altura do chão mais próximo embaixo dele. */
  floorBelow(): number {
    return this.floorUnder(this.x, this.y);
  }

  floorUnder(x: number, from: number): number {
    let y = Math.floor(from / 8) * 8;
    for (let i = 0; i < 60 && !this.parts.solidAt(x, y); i++) y += 8;
    return y;
  }

  private standsAt(x: number, floor: number): boolean {
    return this.parts.solidAt(x, floor + 4) && !this.parts.solidAt(x, floor - 8);
  }

  protected blocks(_hit: Hit): boolean {
    return false;
  }

  /** Golpes comuns interrompem o que ele está fazendo? */
  protected get flinches(): boolean {
    return true;
  }

  /** Inimigo comum: sente por inteiro o gelo e as raízes das espadas. */
  protected get isMinor(): boolean {
    return this.flinches;
  }

  /** Um golpe de corpo acabou de machucar alguém. */
  protected afterHit(_target: Combatant): void {}

  protected onDeath(): void {}

  protected force(name: SharedStateName): void {
    this.machine.change(name);
  }

  private die(): void {
    this.force('dying');
    this.onDeath();
    const { body, gore, ashes, coins } = this.config;
    this.parts.bus.emit('enemy:died', {
      x: this.x,
      y: this.y - body.height / 2,
      direction: this.lastHitDirection,
      gore,
      ashes,
      coins,
    });
  }
}
