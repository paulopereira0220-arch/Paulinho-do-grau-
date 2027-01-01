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
  private readonly flasks = el('div', 'hud-flasks');
  private readonly ashes = el('span', 'hud-ashes', '0');
  readonly element = el(
    'div',
    'hud',
    el('div', 'hud-bar hud-health', this.health),
    this.fervorBar,
    el('div', 'hud-row', this.flasks, this.ashes),
    this.boss,
  );

  constructor(bus: EventBus) {
    bus.on('player:vitals', ({ health, maxHealth, fervor, maxFervor, dimensionalCost, flasks, maxFlasks }) => {
      this.flasks.replaceChildren(
        ...Array.from({ length: maxFlasks }, (_, i) => el('i', i < flasks ? 'flask is-full' : 'flask')),
      );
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
    bus.on('ashes:changed', ({ amount, gained }) => {
      this.ashes.textContent = `${amount}`;
      if (gained > 0) this.restart(this.ashes, 'is-gaining');
    });
    bus.on('player:spiked', () => this.restart(this.element, 'is-hurt'));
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
