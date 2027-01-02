import type { CombatSystem, HitOutcome, Swing } from '../../core/combat/CombatSystem';
import { bodyRect, type Rect } from '../../core/geometry';
import type { ProjectilesConfig } from '../../data';
import type { Projectile } from './Projectile';

/** Onda que corre pelo chão depois da pancada do Sineiro. A resposta é pular. */
export class Shockwave implements Projectile {
  readonly isShot = true;
  readonly kind = 'shockwave';
  readonly team = 'enemy';
  readonly bleeds = false;
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  isGone = false;
  previous: { x: number; y: number };
  readonly velocityX: number;
  private readonly swing: Swing;
  private life: number;

  constructor(
    private readonly config: ProjectilesConfig['shockwave'],
    private readonly system: CombatSystem,
    private readonly solidAt: (x: number, y: number) => boolean,
    public x: number,
    readonly y: number,
    direction: 1 | -1,
    readonly breed: string | undefined,
  ) {
    const { damage, width, height, speed, life } = config;
    this.previous = { x, y };
    this.velocityX = direction * speed;
    this.life = life;
    this.swing = {
      attacker: this,
      attack: {
        damage,
        posture: 0,
        windup: 0,
        active: 1,
        recovery: 0,
        range: width,
        top: -height,
        height,
        lunge: 0,
        hitStop: 0.05,
      },
      strength: 'heavy',
      critical: false,
      direction,
      struck: new Set(),
    };
  }

  get hurtbox(): Rect {
    return bodyRect(this.x, this.y, this.config.width, this.config.height);
  }

  fixedUpdate(dt: number): void {
    this.previous = { x: this.x, y: this.y };
    this.x += this.velocityX * dt;
    this.life -= dt;
    // Morre na parede, na beirada ou quando o tempo acaba.
    if (this.life <= 0 || this.solidAt(this.x, this.y - 4) || !this.solidAt(this.x, this.y + 4)) this.isGone = true;
    else this.system.strike(this.swing, this.hurtbox);
  }

  /** Golpes passam por ela. */
  takeHit(): HitOutcome {
    return 'ignored';
  }

  onParried(): void {
    this.isGone = true;
  }
}
