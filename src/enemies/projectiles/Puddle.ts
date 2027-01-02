import type { CombatSystem, HitOutcome, Swing } from '../../core/combat/CombatSystem';
import { bodyRect, type Rect } from '../../core/geometry';
import type { ProjectilesConfig } from '../../data';
import type { Projectile } from './Projectile';

/** Poça de ácido: fica no chão por um tempo e queima quem pisa. A resposta é sair de cima. */
export class Puddle implements Projectile {
  readonly isShot = true;
  readonly kind = 'puddle';
  readonly team = 'enemy';
  readonly bleeds = false;
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  readonly velocityX = 0;
  readonly previous: { x: number; y: number };
  isGone = false;
  /** Negativo = ainda não caiu no chão. */
  age: number;
  private swing: Swing;
  private nextBurn = 0;

  constructor(
    private readonly config: ProjectilesConfig['puddle'],
    private readonly system: CombatSystem,
    readonly x: number,
    readonly y: number,
    delay: number,
    private readonly direction: 1 | -1,
    readonly breed: string | undefined,
  ) {
    this.previous = { x, y };
    this.age = -delay;
    this.swing = this.createSwing();
  }

  get hurtbox(): Rect {
    return bodyRect(this.x, this.y, this.config.width * this.size, this.config.height);
  }

  /** De 0 a 1: cresce ao cair e encolhe ao secar. */
  get size(): number {
    const { spread, life } = this.config;
    return Math.max(0, Math.min(1, this.age / spread, (life - this.age) / (spread * 2)));
  }

  fixedUpdate(dt: number): void {
    this.age += dt;
    if (this.age < 0) return;
    if (this.age >= this.config.life) {
      this.isGone = true;
      return;
    }
    this.nextBurn -= dt;
    if (this.nextBurn <= 0) {
      this.nextBurn = this.config.every;
      this.swing = this.createSwing();
    }
    this.system.strike(this.swing, this.hurtbox);
  }

  takeHit(): HitOutcome {
    return 'ignored';
  }

  /** Chão não se apara: a poça continua lá. */
  onParried(): void {}

  private createSwing(): Swing {
    const { damage, width, height } = this.config;
    const timing = { windup: 0, active: 1, recovery: 0 };
    return {
      attacker: this,
      attack: { damage, posture: 0, hitStop: 0.02, range: width, top: -height, height, lunge: 0, ...timing },
      strength: 'light',
      critical: false,
      direction: this.direction,
      struck: new Set(),
    };
  }
}
