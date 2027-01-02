import type { CombatSystem, HitOutcome, Swing } from '../../core/combat/CombatSystem';
import { bodyRect, type Rect } from '../../core/geometry';
import type { ProjectilesConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import type { DropLook, Projectile } from './Projectile';

/** Gota de ácido ou de sangue que cai do teto. O chão brilha onde ela vai cair: a resposta é sair dali. */
export class AcidDrop implements Projectile {
  readonly isShot = true;
  readonly kind = 'drop';
  readonly team = 'enemy';
  readonly bleeds = false;
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  readonly velocityX = 0;
  previous: { x: number; y: number };
  isGone = false;
  y: number;
  /** Negativo = ainda avisando. */
  age: number;
  private speed = 0;
  private readonly swing: Swing;

  constructor(
    private readonly config: ProjectilesConfig['drop'],
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    readonly x: number,
    /** Altura do chão onde ela vai bater. */
    readonly floor: number,
    delay: number,
    damage: number,
    readonly breed: string | undefined,
    readonly look: DropLook = 'acid',
  ) {
    const { height, size, warning } = config;
    this.y = floor - height;
    this.previous = { x, y: this.y };
    this.age = -warning - delay;
    const timing = { windup: 0, active: 1, recovery: 0 };
    this.swing = {
      attacker: this,
      attack: { damage, posture: 0, hitStop: 0.03, range: size, top: -size, height: size, lunge: 0, ...timing },
      strength: 'light',
      critical: false,
      direction: 1,
      struck: new Set(),
    };
  }

  /** De 0 a 1 durante o aviso. Antes da vez dela, negativo. */
  get warning(): number {
    return 1 + this.age / this.config.warning;
  }

  get hurtbox(): Rect {
    return bodyRect(this.x, this.y, this.config.size, this.config.size * 1.6);
  }

  fixedUpdate(dt: number): void {
    this.previous = { x: this.x, y: this.y };
    this.age += dt;
    if (this.age < 0) return;
    this.speed += this.config.gravity * dt;
    this.y = Math.min(this.floor, this.y + this.speed * dt);
    if (this.system.strike(this.swing, this.hurtbox) > 0 || this.y >= this.floor) this.burst();
  }

  takeHit(): HitOutcome {
    return 'ignored';
  }

  onParried(): void {
    this.burst();
  }

  private burst(): void {
    if (this.isGone) return;
    this.isGone = true;
    this.bus.emit('projectile:burst', { x: this.x, y: this.y - 4, look: this.look === 'blood' ? 'gore' : 'acid' });
  }
}
