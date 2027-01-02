import type { CombatSystem, HitOutcome, Swing } from '../../core/combat/CombatSystem';
import { bodyRect, type Rect } from '../../core/geometry';
import type { ProjectilesConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import type { GeyserLook, Projectile } from './Projectile';

/** Coluna de sangue ou de ácido que sai do chão. Primeiro avisa, depois fere quem ficou em cima. */
export class Geyser implements Projectile {
  readonly isShot = true;
  readonly kind = 'geyser';
  readonly team = 'enemy';
  readonly bleeds = false;
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  readonly velocityX = 0;
  readonly previous: { x: number; y: number };
  isGone = false;
  /** Negativo = ainda avisando. */
  age: number;
  private readonly swing: Swing;

  constructor(
    private readonly config: ProjectilesConfig['geyser'],
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    readonly x: number,
    readonly y: number,
    delay: number,
    readonly breed: string | undefined,
    readonly look: GeyserLook = 'blood',
  ) {
    const { damage, width, height, warning } = config;
    this.previous = { x, y };
    this.age = -warning - delay;
    const timing = { windup: 0, active: 1, recovery: 0 };
    const reach = { range: width, top: -height, height, lunge: 0 };
    this.swing = {
      attacker: this,
      attack: { damage, posture: 0, hitStop: 0.05, ...timing, ...reach },
      strength: 'heavy',
      critical: false,
      direction: 1,
      struck: new Set(),
    };
  }

  get hurtbox(): Rect {
    return bodyRect(this.x, this.y, this.config.width, this.config.height);
  }

  /** De 0 a 1 durante o aviso. Antes da vez dela, negativo. */
  get warning(): number {
    return 1 + this.age / this.config.warning;
  }

  /** De 0 a 1 enquanto está fora do chão. */
  get progress(): number {
    return this.age / this.config.life;
  }

  fixedUpdate(dt: number): void {
    const before = this.age;
    this.age += dt;
    if (this.age < 0) return;
    if (before < 0) this.bus.emit('enemy:geyser', { x: this.x, y: this.y, look: this.look });
    if (this.age >= this.config.life) this.isGone = true;
    // Na descida ela já não fere.
    else if (this.progress < 0.7) this.system.strike(this.swing, this.hurtbox);
  }

  takeHit(): HitOutcome {
    return 'ignored';
  }

  onParried(): void {
    this.isGone = true;
  }
}
