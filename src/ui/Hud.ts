import type { EventBus } from '../services/EventBus';
import { el } from './dom';

/** Vida e fervor no alto da tela. */
export class Hud {
  private readonly health = el('i', 'hud-fill');
  private readonly fervor = el('i', 'hud-fill');
  private readonly mark = el('b', 'hud-mark');
  private readonly fervorBar = el('div', 'hud-bar hud-fervor', this.fervor, this.mark);
  readonly element = el('div', 'hud', el('div', 'hud-bar hud-health', this.health), this.fervorBar);

  constructor(bus: EventBus) {
    bus.on('player:vitals', ({ health, maxHealth, fervor, maxFervor, dimensionalCost }) => {
      this.health.style.width = `${(health / maxHealth) * 100}%`;
      this.fervor.style.width = `${(fervor / maxFervor) * 100}%`;
      // O risco mostra quanto falta para o Corte Dimensional.
      this.mark.style.left = `${(dimensionalCost / maxFervor) * 100}%`;
      this.fervorBar.classList.toggle('is-ready', fervor >= dimensionalCost);
      this.element.classList.toggle('is-low', health <= maxHealth * 0.3);
    });
    bus.on('player:denied', () => this.restart(this.fervorBar, 'is-denied'));
    bus.on('combat:hit', ({ target }) => {
      if (target === 'player') this.restart(this.element, 'is-hurt');
    });
  }

  /** Reinicia uma animação CSS, mesmo que ela ainda esteja tocando. */
  private restart(element: HTMLElement, name: string): void {
    element.classList.remove(name);
    void element.offsetWidth;
    element.classList.add(name);
  }
}
