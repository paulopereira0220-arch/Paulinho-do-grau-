import { artifactById } from '../artifacts/artifacts';
import { artifactsConfig, type ArtifactConfig, type ArtifactId, type BowConfig, type SwordConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import type { GameState } from '../services/GameState';
import { bowById } from './bows';
import { swordById } from './swords';

/** Moedas, compra e troca de espadas, arcos, artefatos e poções. */
export class Armory {
  /** A vela já salvou o Paulinho e só acende de novo no altar. */
  private candleOut = false;

  constructor(
    private readonly state: GameState,
    private readonly bus: EventBus,
  ) {
    for (const event of ['altar:used', 'player:fallen'] as const) bus.on(event, () => (this.candleOut = false));
  }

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
    this.grant(Math.round(coins * (this.wears('miser') ? artifactById('miser').amount : 1)));
  }

  /** Moedas a mais: do arco dourado ou do menu de debug. */
  grant(coins: number): void {
    this.state.gainCoins(coins);
    this.announce(coins);
  }

  get bow(): BowConfig | null {
    return bowById(this.state.progress.bow);
  }

  ownsBow({ id }: BowConfig): boolean {
    return this.state.progress.bows.includes(id);
  }

  buyBow({ id, price }: BowConfig): boolean {
    return this.settle(this.state.buyBow(id, price), price, () => this.bus.emit('bow:bought', { id }));
  }

  /** Leva o arco ou, se já está com ele, guarda. */
  toggleBow({ id }: BowConfig): void {
    const next = this.state.progress.bow === id ? null : id;
    if (!this.state.equipBow(next)) return;
    this.bus.emit('bow:equipped', { id: next });
    this.bus.emit('save:request');
  }

  ownsArtifact({ id }: ArtifactConfig): boolean {
    return this.state.progress.artifacts.includes(id);
  }

  wears(id: ArtifactId): boolean {
    return this.state.wears(id);
  }

  buyArtifact({ id, price }: ArtifactConfig): boolean {
    return this.settle(this.state.buyArtifact(id, price), price, () => this.bus.emit('artifact:bought', { id }));
  }

  toggleArtifact({ id }: ArtifactConfig): void {
    if (!this.state.toggleArtifact(id)) return;
    this.bus.emit('artifact:worn', { id, on: this.wears(id) });
    this.bus.emit('save:request');
  }

  get potions(): number {
    return this.state.potions;
  }

  buyPotion(): boolean {
    const { price } = artifactsConfig.potion;
    return this.settle(this.state.buyPotion(), price, () => this.bus.emit('potion:bought', { count: this.potions }));
  }

  /** A vela salva uma vez por descanso. */
  snuffCandle(): boolean {
    if (this.candleOut) return false;
    this.candleOut = true;
    return true;
  }

  buy(sword: SwordConfig): boolean {
    const { id, price } = sword;
    return this.settle(this.state.buySword(id, price), price, () => this.bus.emit('sword:bought', { id }));
  }

  private settle(paid: boolean, price: number, tell: () => void): boolean {
    if (!paid) {
      this.bus.emit('shop:refused');
      return false;
    }
    this.announce(-price);
    tell();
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
