import { Fervor } from '../core/components/Fervor';
import { Health } from '../core/components/Health';
import type { CombatConfig } from '../data';
import type { EventBus } from './EventBus';

/** Vida e fervor do jogador. Ficam fora da sala, para não se perderem ao trocar de sala. */
export class Vitals {
  /** Ligado só pelo menu de debug. */
  debugInvincible = false;
  readonly health: Health;
  readonly fervor: Fervor;
  private flaskCount: number;

  constructor(
    private readonly config: CombatConfig,
    private readonly bus: EventBus,
  ) {
    this.health = new Health(config.player.maxHealth);
    this.fervor = new Fervor(config.player.maxFervor);
    this.flaskCount = config.healing.flasks;
  }

  /** Vida máxima: a do começo mais a que os segredos deram. */
  setBonus(bonus: number): void {
    this.health.resize(this.config.player.maxHealth + bonus);
  }

  damage(amount: number): void {
    this.health.damage(amount);
    this.announce();
  }

  gainFervor(amount: number): void {
    this.fervor.gain(amount);
    this.announce();
  }

  spendFervor(amount: number): boolean {
    const spent = this.fervor.spend(amount);
    if (spent) this.announce();
    return spent;
  }

  get flasks(): number {
    return this.flaskCount;
  }

  get canDrink(): boolean {
    return this.flaskCount > 0 && this.health.current < this.health.max;
  }

  drink(): void {
    if (!this.canDrink) return;
    this.flaskCount--;
    this.health.heal(this.config.healing.amount);
    this.announce();
  }

  heal(amount: number): void {
    if (this.health.isEmpty || this.health.current >= this.health.max) return;
    this.health.heal(amount);
    this.announce();
  }

  gainFlask(): void {
    this.flaskCount = Math.min(this.flaskCount + 1, this.config.healing.flasks);
    this.announce();
  }

  /** Descanso no altar: vida e frascos cheios. */
  rest(): void {
    this.health.refill();
    this.flaskCount = this.config.healing.flasks;
    this.announce();
  }

  /** Volta como estava no save. null = cheio. */
  restore(health: number | null, flasks: number | null): void {
    this.reset();
    if (health !== null && health > 0) this.health.damage(this.health.max - health);
    if (flasks !== null) this.flaskCount = Math.min(flasks, this.config.healing.flasks);
    this.announce();
  }

  reset(): void {
    this.fervor.empty();
    this.rest();
  }

  /** Conta a situação atual para a interface. */
  announce(): void {
    this.bus.emit('player:vitals', {
      health: this.health.current,
      maxHealth: this.health.max,
      fervor: this.fervor.current,
      maxFervor: this.fervor.max,
      dimensionalCost: this.config.dimensional.cost,
      flasks: this.flaskCount,
      maxFlasks: this.config.healing.flasks,
    });
  }
}
