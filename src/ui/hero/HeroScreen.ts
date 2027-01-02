import type { Services } from '../../services';
import { el } from '../dom';
import { coinPicture, countUp } from './coin';
import { HeroesPage } from './HeroesPage';
import { HeroPortrait } from './HeroPortrait';
import { ProfilePage } from './ProfilePage';
import { RingsPage } from '../rings/RingsPage';
import { createItems } from './shopItems';
import { ShopPage } from './ShopPage';

export type HeroTab = 'heroes' | 'profile' | 'shop' | 'rings';

/** Pedido de escolha de herói, feito pela tela de início. */
export interface HeroPick {
  /** Jogo novo: não há mochila nem loja para mostrar ainda. */
  fresh: boolean;
  onPick: () => void;
}

/** Página do herói, com quatro abas: a escolha (só antes de jogar), o perfil com a mochila, a loja e os anéis. */
export class HeroScreen {
  readonly element: HTMLElement;
  private readonly portrait = new HeroPortrait();
  private readonly heroes: HeroesPage;
  private readonly profile: ProfilePage;
  private readonly shop: ShopPage;
  private readonly rings: RingsPage;
  private readonly items: ReturnType<typeof createItems>;
  private readonly coins = el('b', '', '0');
  private readonly purse = el('div', 'hero-purse', coinPicture(), this.coins);
  private readonly tabs = new Map<HeroTab, HTMLButtonElement>();
  private tab: HeroTab = 'profile';
  private pick: HeroPick | null = null;
  private frame = 0;
  private last = 0;
  private time = 0;

  constructor(
    private readonly services: Services,
    onClose: () => void,
  ) {
    const { bus } = services;
    this.items = createItems(services.armory);
    this.heroes = new HeroesPage(services, this.items, this.portrait, () => this.choose(onClose));
    this.profile = new ProfilePage(services, this.items, this.portrait, (section) => {
      this.shop.open(section);
      this.show('shop');
    });
    this.shop = new ShopPage(services, this.items);
    this.rings = new RingsPage(services);
    const close = el('button', 'hero-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fechar');
    close.addEventListener('click', onClose);
    this.element = el(
      'section',
      'screen hero',
      el(
        'header',
        'hero-header',
        el(
          'nav',
          'hero-tabs',
          this.addTab('heroes', 'Heróis'),
          this.addTab('profile', 'Perfil'),
          this.addTab('shop', 'Loja'),
          this.addTab('rings', 'Conquistas'),
        ),
        this.purse,
        close,
      ),
      this.heroes.element,
      this.profile.element,
      this.shop.element,
      this.rings.element,
    );
    this.element.hidden = true;
    bus.on('coins:changed', ({ amount, gained }) => countUp(this.coins, amount, gained === 0 || !this.isOpen));
    bus.on('shop:refused', () => {
      this.purse.classList.remove('is-short');
      void this.purse.offsetWidth;
      this.purse.classList.add('is-short');
    });
    for (const event of [
      'sword:bought',
      'sword:equipped',
      'bow:bought',
      'bow:equipped',
      'artifact:bought',
      'artifact:worn',
      'potion:bought',
    ] as const)
      bus.on(event, () => this.refresh());
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  /** Com `pick`, a aba dos heróis aparece e a escolha segue para os mundos. */
  open(tab: HeroTab, pick: HeroPick | null = null): void {
    this.pick = pick;
    this.element.hidden = false;
    for (const [name, button] of this.tabs) button.hidden = name === 'heroes' ? !pick : pick?.fresh === true;
    this.purse.hidden = pick?.fresh === true;
    this.services.armory.announce();
    this.show(tab);
    this.last = 0;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.draw);
  }

  /** Controle e teclado: o botão de pular confirma o herói. */
  confirm(): void {
    if (this.tab === 'heroes') this.heroes.confirm();
  }

  close(): void {
    this.element.hidden = true;
    cancelAnimationFrame(this.frame);
  }

  private choose(leave: () => void): void {
    const { pick } = this;
    leave();
    pick?.onPick();
  }

  private show(tab: HeroTab): void {
    this.tab = tab;
    this.element.dataset.tab = tab;
    for (const [name, button] of this.tabs) button.classList.toggle('is-active', name === tab);
    this.heroes.element.hidden = tab !== 'heroes';
    this.profile.element.hidden = tab !== 'profile';
    this.shop.element.hidden = tab !== 'shop';
    this.rings.element.hidden = tab !== 'rings';
    if (tab === 'heroes') this.heroes.open(this.pick?.fresh === true);
    else if (tab === 'profile') this.profile.open();
    else if (tab === 'shop') this.shop.open();
    else this.rings.open();
    this.refresh();
  }

  private refresh(): void {
    if (!this.isOpen) return;
    const { armory } = this.services;
    const next = Object.values(this.items)
      .flat()
      .some((item) => !item.stock && !item.isOwned() && item.price <= armory.coins);
    // Um ponto vermelho avisa que já dá para comprar alguma coisa.
    this.tabs.get('shop')!.classList.toggle('has-news', next);
    if (this.tab === 'heroes') this.heroes.refresh();
    else if (this.tab === 'profile') this.profile.refresh();
    else if (this.tab === 'shop') this.shop.refresh();
    else this.rings.refresh();
  }

  private addTab(tab: HeroTab, label: string): HTMLButtonElement {
    const button = el('button', 'hero-tab', label);
    button.type = 'button';
    button.addEventListener('click', () => this.show(tab));
    this.tabs.set(tab, button);
    return button;
  }

  private readonly draw = (now: number): void => {
    this.frame = requestAnimationFrame(this.draw);
    const dt = this.last ? Math.min(now - this.last, 100) / 1000 : 0;
    this.last = now;
    this.time += dt;
    if (this.tab === 'heroes') this.heroes.paint(this.time, dt);
    else if (this.tab === 'profile') this.profile.paint(this.time, dt);
    else if (this.tab === 'shop') this.shop.paint(this.time);
  };
}
