import type { Combatant, CombatSystem } from '../core/combat/CombatSystem';
import { combatConfig, type BowConfig } from '../data';
import type { EventBus } from '../services/EventBus';

const { aimRange, aimAngle, fan, size, life, dropAfter, gravity, stuckTime, blastRadius } = combatConfig.bow;
const BLOW = { windup: 0, active: 0.1, recovery: 0, range: 1, top: 0, height: 1, lunge: 0 } as const;
/** Quanto a alma faminta vira por segundo, em radianos. */
const HAUNT_TURN = 5.5;
/** Bola de fogo, poça e coluna também são rivais, mas ninguém mira nelas. */
const isCreature = (target: Combatant) => !target.isShot && !target.isDefeated;
const middle = ({ hurtbox }: Combatant) => hurtbox.y + hurtbox.height / 2;

/** Uma flecha no ar ou cravada na pedra. */
export interface Arrow {
  readonly bow: BowConfig;
  x: number;
  y: number;
  previous: { x: number; y: number };
  vx: number;
  vy: number;
  age: number;
  /** Segundos que ainda fica cravada; null = está voando. */
  stuck: number | null;
  /** Quantos corpos ainda atravessa. */
  pierce: number;
  readonly critical: boolean;
  readonly struck: Set<Combatant>;
}

/** Flechas do Paulinho: mira, voo e o poder de cada arco. O desenho fica em effects/ArrowsView. */
export class Arrows {
  private list: Arrow[] = [];

  constructor(
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
    private readonly random: () => number,
    /** Devolve vida ao Paulinho e soma moedas. */
    private readonly gifts: { heal(amount: number): void; loot(coins: number): void },
  ) {}

  get active(): readonly Arrow[] {
    return this.list;
  }

  /** Ângulo até o inimigo mais perto à frente, sem pedra no meio. Sem ninguém, reto. */
  aim(x: number, y: number, facing: 1 | -1): number {
    let best = { distance: aimRange, angle: 0 };
    for (const target of this.system.rivalsOf('player')) {
      if (!isCreature(target)) continue;
      const ahead = (target.x - x) * facing;
      const down = middle(target) - y;
      const distance = Math.hypot(ahead, down);
      const angle = Math.atan2(down, ahead);
      if (ahead < 8 || distance >= best.distance || Math.abs(angle) > aimAngle) continue;
      if (this.isClear(x, y, target.x, middle(target))) best = { distance, angle };
    }
    return best.angle;
  }

  shoot(bow: BowConfig, x: number, y: number, facing: 1 | -1, angle: number): void {
    for (let i = 0; i < bow.arrows; i++) {
      const turn = angle + (i - (bow.arrows - 1) / 2) * fan;
      this.list.push({
        bow,
        x,
        y,
        previous: { x, y },
        vx: Math.cos(turn) * bow.speed * facing,
        vy: Math.sin(turn) * bow.speed,
        age: 0,
        stuck: null,
        pierce: bow.pierce,
        critical: bow.power.kind === 'crit' && this.random() < bow.power.amount,
        struck: new Set(),
      });
    }
    this.bus.emit('arrow:shot', { bow: bow.id, x, y, facing });
  }

  fixedUpdate(dt: number, owner: Combatant): void {
    for (const arrow of this.list) {
      arrow.previous = { x: arrow.x, y: arrow.y };
      arrow.age += dt;
      if (arrow.stuck !== null) arrow.stuck -= dt;
      else this.fly(arrow, dt, owner);
    }
    this.list = this.list.filter(({ stuck, age }) => (stuck === null ? age < life : stuck > 0));
  }

  private fly(arrow: Arrow, dt: number, owner: Combatant): void {
    if (arrow.bow.power.kind === 'haunt') this.hunt(arrow, dt);
    else if (arrow.age > dropAfter) arrow.vy += gravity * dt;
    // Em passos curtos, para não pular por cima de uma parede fina.
    const steps = Math.ceil((Math.hypot(arrow.vx, arrow.vy) * dt) / 4);
    for (let i = 0; i < steps && arrow.stuck === null; i++) {
      arrow.x += (arrow.vx * dt) / steps;
      arrow.y += (arrow.vy * dt) / steps;
      if (this.solidAt(arrow.x, arrow.y)) this.stick(arrow, owner);
    }
    if (arrow.stuck === null) this.bite(arrow, owner);
  }

  private bite(arrow: Arrow, owner: Combatant): void {
    const { bow, x, y, struck } = arrow;
    const before = struck.size;
    const area = { x: x - size / 2, y: y - size / 2, width: size, height: size };
    this.system.strike(
      {
        attacker: owner,
        attack: { ...BLOW, damage: bow.damage, posture: bow.posture, hitStop: 0.02 },
        strength: 'light',
        critical: arrow.critical,
        direction: arrow.vx < 0 ? -1 : 1,
        struck,
        onDamaged: (target) => this.curse(bow, target),
      },
      area,
    );
    const touched = struck.size - before;
    if (touched === 0) return;
    this.bus.emit('arrow:hit', { bow: bow.id, x, y });
    if (bow.power.kind === 'blast') this.explode(arrow, owner);
    arrow.pierce -= touched;
    if (arrow.pierce < 0) arrow.stuck = 0;
  }

  private curse({ power }: BowConfig, target: Combatant): void {
    const { kind, amount, time } = power;
    if (kind === 'poison' || kind === 'burn' || kind === 'chill') target.afflict?.({ kind, amount, seconds: time });
    else if (kind === 'root') target.root?.(time);
    else if (kind === 'haunt') this.gifts.heal(amount);
    else if (kind === 'greed' && target.isDefeated) this.gifts.loot(amount);
  }

  private stick(arrow: Arrow, owner: Combatant): void {
    arrow.stuck = stuckTime;
    this.bus.emit('arrow:stuck', { bow: arrow.bow.id, x: arrow.x, y: arrow.y });
    if (arrow.bow.power.kind !== 'blast') return;
    this.explode(arrow, owner);
    arrow.stuck = 0;
  }

  /** Cada metade da explosão empurra para o seu lado. */
  private explode({ bow, x, y, struck }: Arrow, owner: Combatant): void {
    this.bus.emit('arrow:blast', { bow: bow.id, x, y });
    const attack = { ...BLOW, damage: bow.power.amount, posture: bow.posture, hitStop: 0.03 };
    for (const direction of [-1, 1] as const) {
      const left = direction === -1 ? x - blastRadius : x;
      const half = { x: left, y: y - blastRadius, width: blastRadius, height: blastRadius * 2 };
      this.system.strike(
        { attacker: owner, attack, strength: 'heavy', critical: false, plain: true, direction, struck },
        half,
      );
    }
  }

  /** Vira aos poucos para quem estiver mais perto. */
  private hunt(arrow: Arrow, dt: number): void {
    const speed = Math.hypot(arrow.vx, arrow.vy);
    const prey = this.system
      .rivalsOf('player')
      .filter((target) => isCreature(target) && !arrow.struck.has(target))
      .map((target) => ({ dx: target.x - arrow.x, dy: middle(target) - arrow.y }))
      .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0];
    if (!prey || Math.hypot(prey.dx, prey.dy) > aimRange) return;
    const now = Math.atan2(arrow.vy, arrow.vx);
    const gap = Math.atan2(prey.dy, prey.dx) - now;
    const turn = Math.atan2(Math.sin(gap), Math.cos(gap));
    const angle = now + Math.sign(turn) * Math.min(Math.abs(turn), HAUNT_TURN * dt);
    arrow.vx = Math.cos(angle) * speed;
    arrow.vy = Math.sin(angle) * speed;
  }

  private isClear(x: number, y: number, toX: number, toY: number): boolean {
    const steps = Math.ceil(Math.hypot(toX - x, toY - y) / 8);
    for (let i = 1; i < steps; i++) {
      if (this.solidAt(x + ((toX - x) * i) / steps, y + ((toY - y) * i) / steps)) return false;
    }
    return true;
  }
}
