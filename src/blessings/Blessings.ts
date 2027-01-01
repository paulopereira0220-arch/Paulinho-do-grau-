import type { BlessingConfig, BlessingId } from '../data';
import type { EventBus } from '../services/EventBus';
import type { GameState } from '../services/GameState';
import { blessingById, drawBlessings } from './blessingList';

/** Marca de quem já recebeu a primeira bênção. A sineira comenta. */
export const BLESSED_FLAG = 'primeira-bencao';

/** Oferta, escolha e lista das bênçãos desta vida. Morrer leva todas. */
export class Blessings {
  constructor(
    private readonly state: GameState,
    private readonly bus: EventBus,
    private readonly random: () => number = Math.random,
  ) {}

  get active(): BlessingConfig[] {
    return this.state.progress.blessings.map((id) => blessingById(id as BlessingId));
  }

  has(id: BlessingId): boolean {
    return this.state.progress.blessings.includes(id);
  }

  /** O sino desta sala ainda tem o que dar? */
  isSilent(shrine: string): boolean {
    return this.state.progress.shrines.includes(shrine);
  }

  /** Tocou o sino: a interface mostra as três. `shrine` nulo é a oferta de teste do menu de debug. */
  offer(shrine: string | null): void {
    const choices = drawBlessings(this.state.progress.blessings, this.random);
    if (choices.length > 0) this.bus.emit('blessing:offered', { shrine, choices });
  }

  choose(id: BlessingId, shrine: string | null): void {
    if (this.has(id)) return;
    this.state.bless(id, shrine);
    this.state.setFlag(BLESSED_FLAG);
    this.bus.emit('blessing:chosen', { id, shrine });
    this.announce();
    this.bus.emit('save:request');
  }

  announce(): void {
    this.bus.emit('blessings:changed', { active: this.active });
  }
}
