import type { Combatant, CombatSystem, HitStrength } from '../core/combat/CombatSystem';
import type { BlessingConfig, BlessingId } from '../data';
import type { EventBus } from '../services/EventBus';
import type { Vitals } from '../services/Vitals';
import { blessingById } from './blessingList';

/** Abaixo desta parte da vida, a Última Hora vale. */
const AGONY_BELOW = 0.4;
/** Tempo em que a fenda fere depois de explodir. */
const SCAR_OPEN = 0.1;
const TIMING = { windup: 0, active: 0.1, recovery: 0, range: 1, top: 0, height: 1, lunge: 0 } as const;

/** O que uma bênção deixou na sala: onda, rastro ou fenda. `x` é o meio e `y` é a base. */
export interface Echo {
  readonly blessing: BlessingConfig;
  readonly facing: 1 | -1;
  x: number;
  readonly y: number;
  age: number;
  readonly life: number;
  previousX: number;
  /** Quem já foi atingido. O rastro inteiro de um dash divide a mesma lista. */
  readonly struck: Set<Combatant>;
}

/** Efeito de cada bênção durante a luta. Os números ficam em blessings.json. */
export class BlessingPowers {
  echoes: Echo[] = [];
  private dashStruck = new Set<Combatant>();
  private lastTrail: number | null = null;

  constructor(
    private readonly has: (id: BlessingId) => boolean,
    private readonly owner: Combatant,
    private readonly system: CombatSystem,
    private readonly vitals: Vitals,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {}

  /** Multiplica todo dano que sai do Paulinho. */
  get damageScale(): number {
    const { current, max } = this.vitals.health;
    return this.has('agony') && current < max * AGONY_BELOW ? 1 + blessingById('agony').amount : 1;
  }

  onThirdHit(facing: 1 | -1): void {
    if (this.has('toll')) this.leave('toll', this.owner.x + facing * 30, facing);
  }

  /** O golpe do botão Corte saiu. `range` é até onde ele foi. */
  onCut(facing: 1 | -1, range: number): void {
    if (!this.has('scar')) return;
    const { width } = blessingById('scar');
    this.leave('scar', this.owner.x + facing * Math.min(range / 2, width / 2), facing);
  }

  onParry(): void {
    if (!this.has('mercy')) return;
    this.vitals.heal(blessingById('mercy').amount);
    this.bus.emit('blessing:stirred', { id: 'mercy', x: this.owner.x, y: this.owner.y });
  }

  onExecute(): void {
    if (!this.has('harvest')) return;
    this.vitals.gainFervor(blessingById('harvest').amount);
    this.bus.emit('blessing:stirred', { id: 'harvest', x: this.owner.x, y: this.owner.y });
  }

  fixedUpdate(dt: number, dashing: boolean, facing: 1 | -1): void {
    this.trail(dashing, facing);
    for (const echo of this.echoes) this.advance(echo, dt);
    this.echoes = this.echoes.filter(({ age, life }) => age < life);
  }

  private trail(dashing: boolean, facing: 1 | -1): void {
    if (!dashing || !this.has('trail')) {
      this.lastTrail = null;
      return;
    }
    if (this.lastTrail === null) this.dashStruck = new Set();
    else if (Math.abs(this.owner.x - this.lastTrail) < blessingById('trail').amount) return;
    this.lastTrail = this.owner.x;
    this.leave('trail', this.owner.x, facing, this.dashStruck);
  }

  private leave(id: BlessingId, x: number, facing: 1 | -1, struck = new Set<Combatant>()): void {
    const blessing = blessingById(id);
    const life = blessing.life + (id === 'scar' ? SCAR_OPEN : 0);
    this.echoes.push({ blessing, facing, x, previousX: x, y: this.owner.y, age: 0, life, struck });
    this.bus.emit('blessing:echo', { id, x, y: this.owner.y });
  }

  private advance(echo: Echo, dt: number): void {
    const { id, speed, life, width, height } = echo.blessing;
    const before = echo.age;
    echo.age += dt;
    echo.previousX = echo.x;
    echo.x += echo.facing * speed * dt;
    // A onda para na parede.
    if (speed > 0 && this.solidAt(echo.x + (echo.facing * width) / 2, echo.y - 20)) echo.age = echo.life;
    if (id === 'scar') {
      if (echo.age < life) return;
      if (before < life) this.bus.emit('blessing:burst', { id, x: echo.x, y: echo.y });
    }
    const { damage, posture } = echo.blessing;
    const strength: HitStrength = id === 'scar' ? 'dimensional' : 'light';
    const area = { x: echo.x - width / 2, y: echo.y - height, width, height };
    this.system.strike(
      {
        attacker: this.owner,
        attack: { ...TIMING, damage, posture, hitStop: id === 'scar' ? 0.03 : 0.01 },
        strength,
        critical: false,
        plain: true,
        direction: echo.facing,
        struck: echo.struck,
      },
      area,
    );
  }
}
