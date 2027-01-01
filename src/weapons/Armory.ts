import type { SwordConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import type { GameState } from '../services/GameState';
import { swordById } from './swords';

/** Moedas, compra e troca de espadas. */
export class Armory {
  constructor(
    private readonly state: GameState,
    private readonly bus: EventBus,
  ) {}

  get coins(): number {
    return this.state.progress.coins;
  }

  get equipped(): SwordConfig {
    return swordById(this.state.progress.sword);
  }

  owns({ id }: SwordConfig): boolean {
    return this.state.ownsSword(id);
  }

  /** Um inimigo morreu. Boneco de treino não conta. */
  reward(coins: number): void {
    if (coins <= 0) return;
    this.state.countKill();
    this.state.gainCoins(coins);
    this.announce(coins);
  }

  /** Moedas de teste, pelo menu de debug. */
  grant(coins: number): void {
    this.state.gainCoins(coins);
    this.announce(coins);
  }

  buy(sword: SwordConfig): boolean {
    if (!this.state.buySword(sword.id, sword.price)) {
      this.bus.emit('shop:refused');
      return false;
    }
    this.announce(-sword.price);
    this.bus.emit('sword:bought', { id: sword.id });
    this.bus.emit('save:request');
    return true;
  }

  equip(sword: SwordConfig): void {
    if (!this.state.equipSword(sword.id)) return;
    this.bus.emit('sword:equipped', { id: sword.id });
    this.bus.emit('save:request');
  }

  announce(gained = 0): void {
    this.bus.emit('coins:changed', { amount: this.coins, gained });
  }
}
