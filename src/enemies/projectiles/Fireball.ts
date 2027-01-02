import type { Combatant, CombatSystem, Hit, HitOutcome, Swing, Team } from '../../core/combat/CombatSystem';
import type { Rect } from '../../core/geometry';
import type { AttackConfig, ProjectilesConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import type { Projectile, ShotLook } from './Projectile';

const attackOf = (damage: number, size: number): AttackConfig => ({
  damage,
  posture: 15,
  windup: 0,
  active: 1,
  recovery: 0,
  range: size,
  top: 0,
  height: size,
  lunge: 0,
  hitStop: 0.03,
});

/** Bola de fogo, caveira ou ácido. As garras a destroem, e o aparo a devolve para quem atirou. */
export class Fireball implements Projectile {
  readonly isCounterOpen = false;
  readonly isExecutable = false;
  team: Team = 'enemy';
  readonly bleeds = false;
  isGone = false;
  previous: { x: number; y: number };
  private swing: Swing;
  private life: number;

  constructor(
    private readonly config: ProjectilesConfig['fireball'],
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
    private readonly shooter: Combatant,
    public x: number,
    public y: number,
    public velocityX: number,
    private velocityY: number,
    readonly kind: ShotLook = 'fireball',
  ) {
    this.previous = { x, y };
    this.life = config.life;
    this.swing = this.createSwing(config.damage);
    system.add(this);
  }

  get breed(): string | undefined {
    return this.shooter.breed;
  }

  get hurtbox(): Rect {
    const { size } = this.config;
    return { x: this.x - size / 2, y: this.y - size / 2, width: size, height: size };
  }

  fixedUpdate(dt: number): void {
    this.previous = { x: this.x, y: this.y };
    this.x += this.velocityX * dt;
    this.y += this.velocityY * dt;
    this.life -= dt;
    if (this.life <= 0 || this.solidAt(this.x, this.y)) this.burst();
    else if (this.system.strike(this.swing, this.hurtbox) > 0) this.burst();
  }

  takeHit(_hit: Hit): HitOutcome {
    this.burst();
    return 'destroyed';
  }

  /** Volta na direção de quem atirou, mais rápida e mais forte. */
  onParried(): void {
    const dx = this.shooter.x - this.x;
    const dy = this.shooter.y - 14 - this.y;
    const distance = Math.hypot(dx, dy) || 1;
    this.velocityX = (dx / distance) * this.config.returnSpeed;
    this.velocityY = (dy / distance) * this.config.returnSpeed;
    this.team = 'player';
    this.life = this.config.life;
    this.swing = this.createSwing(this.config.returnDamage);
  }

  private createSwing(damage: number): Swing {
    return {
      attacker: this,
      attack: attackOf(damage, this.config.size),
      strength: 'light',
      critical: false,
      direction: this.velocityX < 0 ? -1 : 1,
      struck: new Set(),
    };
  }

  private burst(): void {
    if (this.isGone) return;
    this.isGone = true;
    this.system.remove(this);
    this.bus.emit('projectile:burst', { x: this.x, y: this.y, look: this.kind });
  }
}
