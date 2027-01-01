import { swordsConfig, type SwordConfig } from '../../data';
import type { Services } from '../../services';
import { el } from '../dom';
import { coinPicture } from './coin';
import { POWER_ICONS } from './icons';
import { specialPicture } from './specialPicture';
import { SwordPicture } from './SwordPicture';
import { strengthOf } from './swordStats';

interface Card {
  sword: SwordConfig;
  element: HTMLButtonElement;
  picture: SwordPicture;
  price: HTMLElement;
}

const STRONGEST = Math.max(...swordsConfig.map(strengthOf));
const LONGEST = Math.max(...swordsConfig.map(({ reach }) => reach));
const FASTEST = Math.max(...swordsConfig.map(({ pace }) => 1 / pace));

/** Espadas à venda à esquerda; a escolhida, grande, à direita. */
export class ShopPage {
  readonly element: HTMLElement;
  private readonly cards: Card[];
  private readonly list = el('div', 'shop-list scrolls');
  private readonly big = new SwordPicture('crystal');
  private readonly name = el('h2', 'shop-name');
  private readonly lore = el('p', 'shop-lore');
  private readonly power = el('div', 'trait');
  private readonly special = el('div', 'trait');
  private readonly bars = el('div', 'shop-bars');
  private readonly act = el('button', 'gold-button shop-act');
  private readonly detail: HTMLElement;
  private selected: SwordConfig;
  private shown = '';

  constructor(private readonly services: Services) {
    const { armory, bus } = services;
    this.cards = swordsConfig.filter(({ price }) => price > 0).map((sword, i) => this.addCard(sword, i));
    this.selected = this.cards[0]!.sword;
    this.list.append(...this.cards.map(({ element }) => element));
    this.act.type = 'button';
    this.act.addEventListener('click', () => {
      if (armory.owns(this.selected)) armory.equip(this.selected);
      else armory.buy(this.selected);
    });
    this.detail = el(
      'section',
      'panel shop-detail',
      el('div', 'shop-show', el('i', 'shop-halo'), el('i', 'shop-halo'), this.big.element),
      this.name,
      this.lore,
      this.power,
      this.special,
      el('div', 'shop-foot', this.bars, this.act),
    );
    this.element = el('div', 'hero-page shop', this.list, this.detail);
    bus.on('sword:bought', () => {
      this.detail.classList.remove('is-bought');
      void this.detail.offsetWidth;
      this.detail.classList.add('is-bought');
    });
  }

  open(): void {
    // Começa na mais barata que ainda falta.
    const { armory } = this.services;
    this.selected = this.cards.find(({ sword }) => !armory.owns(sword))?.sword ?? this.selected;
    this.detail.classList.remove('is-bought');
  }

  refresh(): void {
    const { armory } = this.services;
    for (const { sword, element, price } of this.cards) {
      const owned = armory.owns(sword);
      element.classList.toggle('is-selected', sword.id === this.selected.id);
      element.classList.toggle('is-owned', owned);
      element.classList.toggle('is-far', !owned && sword.price > armory.coins);
      if (owned) price.textContent = armory.equipped.id === sword.id ? 'Na mão' : 'Sua';
      else price.replaceChildren(coinPicture(), sword.price.toLocaleString('pt-BR'));
    }
    this.showDetail();
  }

  paint(time: number): void {
    this.big.paint(time);
    for (const { picture } of this.cards) picture.paint(time);
  }

  private showDetail(): void {
    const { selected } = this;
    const { armory } = this.services;
    if (this.shown !== selected.id) {
      this.shown = selected.id;
      this.big.show(selected);
      this.name.textContent = selected.name;
      this.lore.textContent = selected.text;
      this.detail.style.setProperty('--tone', selected.colors.main);
      this.detail.style.setProperty('--tone-light', selected.colors.light);
      const icon = el('span', 'trait-icon');
      icon.innerHTML = POWER_ICONS[selected.power.kind];
      this.fill(this.power, icon, selected.power);
      this.fill(this.special, el('span', 'trait-icon', specialPicture(selected)), selected.special);
      this.bars.replaceChildren(
        bar('Força', strengthOf(selected) / STRONGEST),
        bar('Velocidade', 1 / selected.pace / FASTEST),
        bar('Alcance', (30 + selected.reach) / (30 + LONGEST)),
      );
      this.detail.classList.remove('is-new');
      void this.detail.offsetWidth;
      this.detail.classList.add('is-new');
    }
    const missing = selected.price - armory.coins;
    const owned = armory.owns(selected);
    const held = armory.equipped.id === selected.id;
    this.act.disabled = held;
    this.act.classList.toggle('is-short', !owned && missing > 0);
    if (held) this.act.textContent = 'Na mão';
    else if (owned) this.act.textContent = 'Equipar';
    else if (missing > 0) this.act.textContent = `Faltam ${missing.toLocaleString('pt-BR')} moedas`;
    else this.act.replaceChildren('Comprar por ', coinPicture(), selected.price.toLocaleString('pt-BR'));
  }

  private fill(row: HTMLElement, icon: HTMLElement, { name, text }: { name: string; text: string }): void {
    row.replaceChildren(icon, el('div', '', el('b', '', name), el('span', '', text)));
  }

  private addCard(sword: SwordConfig, index: number): Card {
    const picture = new SwordPicture(sword.id, index * 1.7);
    const price = el('span', 'shop-price');
    const element = el('button', 'shop-card', picture.element, el('b', 'shop-card-name', sword.name), price);
    element.type = 'button';
    element.style.setProperty('--tone', sword.colors.main);
    element.addEventListener('click', () => {
      this.selected = sword;
      this.detail.classList.remove('is-bought');
      this.refresh();
    });
    return { sword, element, picture, price };
  }
}

function bar(name: string, part: number): HTMLElement {
  const fill = el('i', '');
  fill.style.setProperty('--part', part.toFixed(3));
  return el('div', 'shop-bar', el('span', '', name), el('em', '', fill));
}
