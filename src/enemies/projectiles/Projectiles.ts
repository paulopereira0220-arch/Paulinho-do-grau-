import type { Combatant, CombatSystem } from '../../core/combat/CombatSystem';
import { projectilesConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { Fireball } from './Fireball';
import type { Projectile } from './Projectile';
import { Shockwave } from './Shockwave';

/** Tudo o que foi atirado na sala. */
export class Projectiles {
  readonly active = new Set<Projectile>();

  constructor(
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {}

  /** Sai em linha reta na direção do alvo. */
  shoot(shooter: Combatant, x: number, y: number, target: { x: number; y: number }): void {
    const { fireball } = projectilesConfig;
    const distance = Math.hypot(target.x - x, target.y - y) || 1;
    const vx = ((target.x - x) / distance) * fireball.speed;
    const vy = ((target.y - y) / distance) * fireball.speed;
    this.active.add(new Fireball(fireball, this.system, this.bus, this.solidAt, shooter, x, y, vx, vy));
    this.bus.emit('enemy:shot');
  }

  quake(x: number, y: number): void {
    for (const side of [-1, 1] as const) {
      const wave = new Shockwave(projectilesConfig.shockwave, this.system, this.solidAt, x + side * 10, y, side);
      this.active.add(wave);
    }
  }

  fixedUpdate(dt: number): void {
    for (const projectile of this.active) {
      projectile.fixedUpdate(dt);
      if (projectile.isGone) this.active.delete(projectile);
    }
  }
}
