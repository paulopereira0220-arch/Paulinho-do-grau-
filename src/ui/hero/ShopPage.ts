import type { Services } from '../../services';
import { el } from '../dom';
import { coinPicture } from './coin';
import type { Picture } from './LootPicture';
import { SECTIONS, type ShopItem, type ShopSection } from './shopItems';
import { ShopStall } from './ShopStall';

interface Card {
  item: ShopItem;
  element: HTMLButtonElement;
  picture: Picture;
  price: HTMLElement;
}

/** A barraca do Seu Nonato: as coisas penduradas no balcão e, à direita, o que foi escolhido. */
export class ShopPage {
  readonly element: HTMLElement;
  private readonly cards: Record<ShopSection, Card[]>;
  private readonly stall = new ShopStall();
  private readonly list = el('div', 'shop-list');
  private readonly tabs: { section: ShopSection; button: HTMLButtonElement; picture: Picture }[];
  private readonly stand = el('div', 'shop-stand');
  private readonly name = el('h2', 'shop-name');
  private readonly lore = el('p', 'shop-lore');
  private readonly traits = el('div', 'shop-traits');
  private readonly bars = el('div', 'shop-bars');
  private readonly act = el('button', 'gold-button shop-act');
  private readonly detail: HTMLElement;
  private big: Picture | null = null;
  private section: ShopSection = 'swords';
  private selected: ShopItem;
  private shown: ShopItem | null = null;

  constructor(
    private readonly services: Services,
    items: Record<ShopSection, ShopItem[]>,
  ) {
    const { bus } = services;
    const sold = (section: ShopSection) =>
      items[section].filter(({ price }) => price > 0).map((item, i) => this.addCard(item, i));
    this.cards = { swords: sold('swords'), bows: sold('bows'), magic: sold('magic') };
    this.selected = this.cards.swords[0]!.item;
    this.tabs = SECTIONS.map(({ id, label }) => {
      // Um item da seção serve de placa para ela. O último arco é o mais claro.
      const picture = items[id].at(id === 'bows' ? -1 : 0)!.picture();
      const button = el('button', 'section-tab shop-tab', picture.element, el('span', '', label));
      button.type = 'button';
      button.addEventListener('click', () => {
        this.browse(id);
        this.stall.say(id);
      });
      return { section: id, button, picture };
    });
    this.act.type = 'button';
    this.act.addEventListener('click', () => {
      if (this.selected.isOwned()) this.selected.toggle();
      else this.selected.buy();
    });
    this.detail = el(
      'section',
      'panel shop-detail',
      el('div', 'shop-show', el('i', 'shop-halo'), el('i', 'shop-halo'), this.stand),
      this.name,
      this.lore,
      this.traits,
      el('div', 'shop-foot', this.bars, this.act),
    );
    this.element = el(
      'div',
      'hero-page shop',
      this.stall.element,
      el('div', 'shop-goods', el('nav', 'section-tabs shop-tabs', ...this.tabs.map(({ button }) => button)), this.list),
      this.detail,
      this.stall.hands,
    );
    for (const event of ['sword:bought', 'bow:bought', 'artifact:bought', 'potion:bought'] as const)
      bus.on(event, () => {
        if (this.element.hidden) return;
        this.stall.say('bought');
        this.stall.takeCoin();
        this.detail.dataset.bought = this.selected.bought;
        this.detail.classList.remove('is-bought');
        void this.detail.offsetWidth;
        this.detail.classList.add('is-bought');
      });
    bus.on('shop:refused', () => this.stall.say('poor'));
    bus.on('sword:equipped', () => {
      if (this.element.hidden) return;
      this.stall.say('held');
      this.stall.raise(services.armory.equipped);
    });
  }

  open(section = this.section): void {
    this.browse(section);
    this.stall.say('greet');
  }

  refresh(): void {
    const { coins } = this.services.armory;
    for (const { item, element, price } of this.cards[this.section]) {
      const owned = item.isOwned();
      element.classList.toggle('is-selected', item === this.selected);
      element.classList.toggle('is-owned', owned);
      element.classList.toggle('is-far', !owned && item.price > coins);
      const stock = item.stock?.();
      element.classList.toggle('is-held', item.isHeld());
      price.textContent = owned ? (item.isHeld() ? item.words.held : 'Tenho') : item.price.toLocaleString('pt-BR');
      element.dataset.stock = stock?.count ? `${stock.count}/${stock.limit}` : '';
    }
    this.showDetail();
  }

  paint(time: number): void {
    this.stall.paint(time);
    this.big?.paint(time);
    for (const { picture } of this.tabs) picture.paint(time);
    for (const { picture } of this.cards[this.section]) picture.paint(time);
  }

  /** Troca de seção e começa no mais barato que ainda falta. */
  private browse(section: ShopSection): void {
    this.section = section;
    for (const tab of this.tabs) tab.button.classList.toggle('is-active', tab.section === section);
    this.list.dataset.section = section;
    const cards = this.cards[section];
    this.selected = (cards.find(({ item }) => !item.isOwned()) ?? cards[0]!).item;
    this.detail.classList.remove('is-bought');
    this.list.replaceChildren(...cards.map(({ element }) => element));
    this.refresh();
  }

  private showDetail(): void {
    const { selected } = this;
    if (this.shown !== selected) this.present(selected);
    const missing = selected.price - this.services.armory.coins;
    const owned = selected.isOwned();
    const held = selected.isHeld();
    const stock = selected.stock?.();
    const full = stock !== undefined && stock.count >= stock.limit;
    this.act.disabled = full || (held && selected.words.drop === null);
    this.act.classList.toggle('is-short', !owned && !full && missing > 0);
    if (held) this.act.textContent = selected.words.drop ?? selected.words.held;
    else if (owned) this.act.textContent = selected.words.use;
    else if (full) this.act.textContent = 'Bolsa cheia';
    else if (missing > 0) this.act.textContent = `Faltam ${missing.toLocaleString('pt-BR')} moedas`;
    else this.act.replaceChildren('Comprar', coinPicture(), selected.price.toLocaleString('pt-BR'));
    if (stock) this.bars.replaceChildren(el('p', 'shop-stock', `Na bolsa: ${stock.count} de ${stock.limit}`));
  }

  private present(item: ShopItem): void {
    this.shown = item;
    this.big = item.picture();
    this.stand.replaceChildren(this.big.element);
    this.name.textContent = item.name;
    this.lore.textContent = item.lore;
    this.detail.style.setProperty('--tone', item.tone);
    this.detail.style.setProperty('--tone-light', item.light);
    this.traits.replaceChildren(
      ...item.traits.map(({ icon, name, text }) =>
        el('div', 'trait', icon(), el('div', '', el('b', '', name), el('span', '', text))),
      ),
    );
    this.bars.replaceChildren(...item.bars.map(([name, part]) => bar(name, part)));
    this.detail.classList.remove('is-new');
    void this.detail.offsetWidth;
    this.detail.classList.add('is-new');
  }

  private addCard(item: ShopItem, index: number): Card {
    const picture = item.picture(index * 1.7);
    const price = el('span', 'shop-price');
    const element = el('button', 'shop-card', picture.element, el('b', 'shop-card-name', item.name), price);
    element.type = 'button';
    element.style.setProperty('--tone', item.tone);
    element.style.setProperty('--index', `${index}`);
    element.addEventListener('click', () => {
      this.selected = item;
      this.detail.classList.remove('is-bought');
      this.refresh();
    });
    return { item, element, picture, price };
  }
}

function bar(name: string, part: number): HTMLElement {
  const fill = el('i', '');
  fill.style.setProperty('--part', part.toFixed(3));
  return el('div', 'shop-bar', el('span', '', name), el('em', '', fill));
}
