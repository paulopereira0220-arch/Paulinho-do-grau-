import type { Combatant, CombatSystem } from '../../core/combat/CombatSystem';
import { projectilesConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { AcidDrop } from './AcidDrop';
import { Fireball } from './Fireball';

import { Geyser } from './Geyser';
import type { DropLook, GeyserLook, Projectile, ShotLook } from './Projectile';
import { Puddle } from './Puddle';
import { Shockwave } from './Shockwave';

/** Tudo o que foi atirado na sala. */
export class Projectiles {
  readonly active = new Set<Projectile>();

  constructor(
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {}

  /** Sai em linha reta na direção do alvo. `turn` desvia a mira, em radianos, para os tiros em leque. */
  shoot(
    shooter: Combatant,
    x: number,
    y: number,
    target: { x: number; y: number },
    turn = 0,
    look: ShotLook = 'fireball',
    /** Quem ele persegue, se for dos que perseguem. */
    prey: Combatant | null = null,
  ): void {
    const config = projectilesConfig[look];
    const angle = Math.atan2(target.y - y, target.x - x) + turn;
    const vx = Math.cos(angle) * config.speed;
    const vy = Math.sin(angle) * config.speed;
    this.active.add(new Fireball(config, this.system, this.bus, this.solidAt, shooter, x, y, vx, vy, look, prey));
    this.bus.emit('enemy:shot', { look });
  }

  quake({ breed }: Combatant, x: number, y: number): void {
    for (const side of [-1, 1] as const) {
      const wave = new Shockwave(projectilesConfig.shockwave, this.system, this.solidAt, x + side * 10, y, side, breed);
      this.active.add(wave);
    }
  }

  /** Coluna de sangue ou de ácido em um ponto do chão. Dentro da parede, não nasce. */
  erupt(
    { breed }: Combatant,
    x: number,
    y: number,
    delay: number,
    { damage = projectilesConfig.geyser.damage, look = 'blood' as GeyserLook } = {},
  ): void {
    if (this.solidAt(x, y - 4) || !this.solidAt(x, y + 4)) return;
    this.active.add(
      new Geyser({ ...projectilesConfig.geyser, damage }, this.system, this.bus, x, y, delay, breed, look),
    );
  }

  /** Poça de ácido. Só fica onde há chão. */
  spill({ breed }: Combatant, x: number, y: number, delay: number, direction: 1 | -1): void {
    if (this.solidAt(x, y - 4) || !this.solidAt(x, y + 4)) return;
    this.active.add(new Puddle(projectilesConfig.puddle, this.system, x, y, delay, direction, breed));
  }

  /** Gota de ácido que cai do teto em cima deste ponto do chão. */
  drip({ breed }: Combatant, x: number, y: number, delay: number, damage: number, look: DropLook = 'acid'): void {
    if (this.solidAt(x, y - 4) || !this.solidAt(x, y + 4)) return;
    this.active.add(new AcidDrop(projectilesConfig.drop, this.system, this.bus, x, y, delay, damage, breed, look));
  }

  /** Tudo o que voava se desfaz. */
  clear(): void {
    for (const projectile of this.active) this.system.remove(projectile);
    this.active.clear();
  }

  fixedUpdate(dt: number): void {
    for (const projectile of this.active) {
      projectile.fixedUpdate(dt);
      if (projectile.isGone) this.active.delete(projectile);
    }
  }
}
