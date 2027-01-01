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

  constructor(
    private readonly config: CombatConfig,
    private readonly bus: EventBus,
  ) {
    this.health = new Health(config.player.maxHealth);
    this.fervor = new Fervor(config.player.maxFervor);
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

  reset(): void {
    this.health.refill();
    this.fervor.empty();
    this.announce();
  }

  /** Conta a situação atual para a interface. */
  announce(): void {
    this.bus.emit('player:vitals', {
      health: this.health.current,
      maxHealth: this.health.max,
      fervor: this.fervor.current,
      maxFervor: this.fervor.max,
      dimensionalCost: this.config.dimensional.cost,
    });
  }
}
