import { HUD_ABILITIES, type HudAbility, type Wait } from '../player/waits';
import type { BlessingConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import { el } from './dom';
import { medal } from './blessings/medal';
import { coinPicture, countUp } from './hero/coin';
import bossBlood from './images/boss-blood.webp?inline';
import bossFrame from './images/boss-frame.webp?inline';
import frame from './images/hud-frame.webp';
import fervorLiquid from './images/orb-fervor.webp?inline';
import healthLiquid from './images/orb-health.webp?inline';

export const ICONS: Record<HudAbility, string> = {
  heal: '<path fill="#d9b979" d="M12.500 3h7v3.500h-7z"/><path fill="#cfc7bb" d="M13.500 6.500h5v6c5 1.500 8 5 8 9 0 5-4.500 8-10.500 8s-10.500-3-10.500-8c0-4 3-7.500 8-9z"/><path fill="#c4161c" d="M7.500 19.500c3-1.500 5.500 1 8.500.500s5.500-2 8.500-.500c.500 5-3 8-8.500 8s-9-3-8.500-8z"/>',
  attack:
    '<path fill="#cfc7bb" d="M27.500 3.500 26 11 14 23l-4-4L22 7z"/><path fill="#8b8494" d="M27.500 3.500 26 11 14 23l-2-2z"/><path fill="#d9b979" d="m7 17 8.500 8.500-2 1.500-3-2-3.500 4-3.500-3.500 4-3.500-2-3z"/>',
  parry:
    '<path fill="#8b8494" d="M16 3c4 2.500 7.500 3.500 11 3.500 0 11-3.500 18-11 22.500C8.500 24.500 5 17.500 5 6.500 8.500 6.500 12 5.500 16 3z"/><path fill="#cfc7bb" d="M16 3v26C8.500 24.500 5 17.500 5 6.500 8.500 6.500 12 5.500 16 3z"/><path fill="#d9b979" d="m16 9 2 4.500 4.500 1.500-4.500 1.500-2 6.500-2-6.500L9.500 15l4.500-1.500z"/>',
  dash: '<path fill="#9a6bff" d="M3 8.500h9l-2 2.500H3zM2 15h8l2 2H2zM3 21.500h7l2 2.500H3z"/><path fill="#cfc7bb" d="m13 5 15 11-15 11 5-11z"/><path fill="#8b8494" d="m28 16-15 11 5-11z"/>',
  grab: '<path fill="#8b8494" d="M9 20h13v8H9z"/><path fill="#d9b979" d="M8.500 24h14v2.500h-14z"/><path fill="#cfc7bb" d="M8 9.500 10.500 8l1.500 2V5l3-1.500L17 5v4l1-4.500 3-.500 1.500 2-.500 5 1.500-3 2.500.500.500 2.500-3 9-3 2h-9L5 15.500l.500-3L8 13z"/><path fill="#c4161c" d="M12 10v4l1 .500V9zM17 9v5l1 .500V8zM22 11l-1 3.500 1 .500 1.500-4.500zM8 13l3 4-1 .500L7 14z"/>',
  dimensional:
    '<path fill="#8a3ffc" d="M3 27C5 13 14 4.500 29 4c-9 4-15 9.500-17 16 5-5 9-7 14-7.500C18 16 12.500 21.500 3 27z"/><path fill="#e2ccff" d="M5 25.500C8 15 15 7.500 26 5 16.500 9.500 11 15 9 22z"/>',
};

interface Slot {
  element: HTMLElement;
  time: HTMLElement;
  waiting: boolean;
  /** O que está escrito, em vigésimos de segundo. */
  shown: number;
}

/** Globos de vida e fervor com as habilidades no meio, embaixo; a barra do chefe fica no alto. */
export class Hud {
  private readonly health = el('i', 'hud-fill', el('i', 'hud-liquid'));
  private readonly fervor = el('i', 'hud-fill', el('i', 'hud-liquid'));
  private readonly fervorOrb = el('div', 'hud-orb hud-fervor', this.fervor);
  private readonly bossName = el('span', 'boss-name');
  private readonly boss = el('div', 'boss', this.bossName, el('i', 'boss-loss'), el('i', 'boss-blood'));
  private readonly flasks = el('b', 'slot-count');
  private readonly ashes = el('span', 'hud-ashes', '0');
  private readonly slots = new Map<HudAbility, Slot>();
  private readonly panel = el('div', 'hud-panel');
  private readonly coins = el('b', '', '0');
  private readonly coinPill = el('div', 'hud-coins', coinPicture(), this.coins);
  private readonly blessings = el('div', 'hud-blessings');
  readonly element = el('div', 'hud', this.panel, this.boss, this.coinPill, this.blessings);

  constructor(bus: EventBus) {
    this.boss.style.setProperty('--boss-frame', `url(${bossFrame})`);
    this.boss.style.setProperty('--boss-blood', `url(${bossBlood})`);
    this.panel.style.setProperty('--health-liquid', `url(${healthLiquid})`);
    this.panel.style.setProperty('--fervor-liquid', `url(${fervorLiquid})`);
    const picture = el('img', 'hud-frame');
    picture.src = frame;
    picture.alt = '';
    this.panel.append(el('div', 'hud-orb hud-health', this.health), this.fervorOrb, picture);
    HUD_ABILITIES.forEach((ability, index) => this.addSlot(ability, index));
    this.slots.get('heal')!.element.append(this.flasks);
    this.panel.append(this.ashes);

    bus.on('player:vitals', ({ health, maxHealth, fervor, maxFervor, dimensionalCost, flasks, potions }) => {
      this.health.style.height = `${(health / maxHealth) * 100}%`;
      this.fervor.style.height = `${(fervor / maxFervor) * 100}%`;
      this.flasks.textContent = `${flasks + potions}`;
      this.slots.get('heal')!.element.classList.toggle('is-empty', flasks + potions === 0);
      // O Corte não tem tempo: o quadrado vai acendendo conforme o fervor chega.
      const cut = this.slots.get('dimensional')!.element;
      cut.style.setProperty('--missing', `${Math.max(0, 1 - fervor / dimensionalCost)}`);
      cut.classList.toggle('is-ready', fervor >= dimensionalCost);
      this.element.classList.toggle('is-low', health <= maxHealth * 0.3);
    });
    bus.on('player:waits', (waits) => {
      for (const [ability, slot] of this.slots) this.showWait(slot, waits[ability]);
    });
    bus.on('boss:vitals', ({ name, health }) => {
      this.boss.classList.toggle('is-visible', health !== null);
      this.bossName.textContent = name;
      if (health !== null) this.boss.style.setProperty('--health', `${health}`);
    });
    bus.on('ashes:changed', ({ amount, gained }) => {
      this.ashes.textContent = `${amount}`;
      if (gained > 0) this.restart(this.ashes, 'is-gaining');
    });
    bus.on('coins:changed', ({ amount, gained }) => {
      countUp(this.coins, amount, gained === 0);
      if (gained <= 0) return;
      this.coinPill.dataset.gained = `+${gained.toLocaleString('pt-BR')}`;
      this.restart(this.coinPill, 'is-gaining');
    });
    bus.on('blessings:changed', ({ active }) => this.showBlessings(active, bus));
    for (const event of ['blessing:echo', 'blessing:stirred'] as const)
      bus.on(event, ({ id }) => {
        const icon = this.blessings.querySelector<HTMLElement>(`[data-id="${id}"]`);
        if (icon) this.restart(icon, 'is-stirring');
      });
    bus.on('player:spiked', () => this.restart(this.panel, 'is-hurt'));
    bus.on('player:denied', () => this.restart(this.slots.get('dimensional')!.element, 'is-denied'));
    bus.on('combat:hit', ({ target }) => {
      if (target === 'player') this.restart(this.panel, 'is-hurt');
    });
  }

  /** Medalhões das bênçãos ativas. Tocar em um lembra o que ele faz. */
  private showBlessings(active: readonly BlessingConfig[], bus: EventBus): void {
    this.blessings.replaceChildren(
      ...active.map(({ id, name, text }) => {
        const button = el('button', 'hud-blessing', medal(id));
        button.type = 'button';
        button.dataset.id = id;
        button.setAttribute('aria-label', name);
        button.addEventListener('click', () => bus.emit('notice', { text: `${name}: ${text}` }));
        return button;
      }),
    );
  }

  private addSlot(ability: HudAbility, index: number): void {
    const time = el('b', 'slot-time');
    const element = el('div', `slot slot-${ability}`);
    element.innerHTML = `<svg viewBox="0 0 32 32">${ICONS[ability]}</svg>`;
    element.append(el('i', 'slot-shade'), time);
    element.style.setProperty('--index', `${index}`);
    this.slots.set(ability, { element, time, waiting: false, shown: -1 });
    this.panel.append(element);
  }

  /** Sombra que gira como um relógio e os segundos que faltam. */
  private showWait(slot: Slot, { left, total }: Wait): void {
    const waiting = left > 0;
    // Vinte vezes por segundo bastam; a cada passo, o navegador repintaria a barra sem parar.
    const ticks = Math.ceil(left * 20);
    if (waiting && ticks !== slot.shown) {
      slot.shown = ticks;
      slot.element.style.setProperty('--wait', (left / total).toFixed(3));
      const text = Math.max(0.1, left).toFixed(1).replace('.', ',');
      if (slot.time.textContent !== text) slot.time.textContent = text;
    }
    if (waiting === slot.waiting) return;
    slot.waiting = waiting;
    slot.element.classList.toggle('is-waiting', waiting);
    // Um clarão avisa que ficou pronta.
    if (!waiting) this.restart(slot.element, 'is-back');
  }

  /** Reinicia uma animação CSS, mesmo que ela ainda esteja tocando. */
  private restart(element: HTMLElement, name: string): void {
    // No quadro seguinte, para não obrigar o navegador a medir a tela no meio do golpe.
    element.classList.remove(name);
    requestAnimationFrame(() => element.classList.add(name));
  }
}
