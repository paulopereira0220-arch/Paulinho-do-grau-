import type { EventBus } from '../services/EventBus';
import { el } from './dom';

/** Vida e fervor no alto da tela; a barra do chefe fica no alto, no meio. */
export class Hud {
  private readonly health = el('i', 'hud-fill');
  private readonly fervor = el('i', 'hud-fill');
  private readonly mark = el('b', 'hud-mark');
  private readonly fervorBar = el('div', 'hud-bar hud-fervor', this.fervor, this.mark);
  private readonly bossName = el('span', 'boss-name');
  private readonly bossHealth = el('i', 'hud-fill');
  private readonly boss = el('div', 'boss', this.bossName, el('div', 'hud-bar boss-health', this.bossHealth));
  readonly element = el('div', 'hud', el('div', 'hud-bar hud-health', this.health), this.fervorBar, this.boss);

  constructor(bus: EventBus) {
    bus.on('player:vitals', ({ health, maxHealth, fervor, maxFervor, dimensionalCost }) => {
      this.health.style.width = `${(health / maxHealth) * 100}%`;
      this.fervor.style.width = `${(fervor / maxFervor) * 100}%`;
      // O risco mostra quanto falta para o Corte Dimensional.
      this.mark.style.left = `${(dimensionalCost / maxFervor) * 100}%`;
      this.fervorBar.classList.toggle('is-ready', fervor >= dimensionalCost);
      this.element.classList.toggle('is-low', health <= maxHealth * 0.3);
    });
    bus.on('boss:vitals', ({ name, health }) => {
      this.boss.classList.toggle('is-visible', health !== null);
      this.bossName.textContent = name;
      if (health !== null) this.bossHealth.style.width = `${health * 100}%`;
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
