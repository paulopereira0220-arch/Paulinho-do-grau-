import type { Services } from '../../services';
import { el } from '../dom';
import { coinPicture, countUp } from './coin';
import { ProfilePage } from './ProfilePage';
import { RingsPage } from '../rings/RingsPage';
import { createItems } from './shopItems';
import { ShopPage } from './ShopPage';

export type HeroTab = 'profile' | 'shop' | 'rings';

/** Página do Paulinho, com três abas: o perfil (com a mochila), a loja e os anéis dos chefes. */
export class HeroScreen {
  readonly element: HTMLElement;
  private readonly profile: ProfilePage;
  private readonly shop: ShopPage;
  private readonly rings: RingsPage;
  private readonly items: ReturnType<typeof createItems>;
  private readonly coins = el('b', '', '0');
  private readonly purse = el('div', 'hero-purse', coinPicture(), this.coins);
  private readonly tabs = new Map<HeroTab, HTMLButtonElement>();
  private tab: HeroTab = 'profile';
  private frame = 0;
  private last = 0;
  private time = 0;

  constructor(
    private readonly services: Services,
    onClose: () => void,
  ) {
    const { bus } = services;
    this.items = createItems(services.armory);
    this.profile = new ProfilePage(services, this.items, (section) => {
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
          this.addTab('profile', 'Perfil'),
          this.addTab('shop', 'Loja'),
          this.addTab('rings', 'Conquistas'),
        ),
        this.purse,
        close,
      ),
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

  open(tab: HeroTab): void {
    this.element.hidden = false;
    this.services.armory.announce();
    this.show(tab);
    this.last = 0;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.draw);
  }

  close(): void {
    this.element.hidden = true;
    cancelAnimationFrame(this.frame);
  }

  private show(tab: HeroTab): void {
    this.tab = tab;
    for (const [name, button] of this.tabs) button.classList.toggle('is-active', name === tab);
    this.profile.element.hidden = tab !== 'profile';
    this.shop.element.hidden = tab !== 'shop';
    this.rings.element.hidden = tab !== 'rings';
    if (tab === 'profile') this.profile.open();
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
    if (this.tab === 'profile') this.profile.refresh();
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
    if (this.tab === 'profile') this.profile.paint(this.time, dt);
    else if (this.tab === 'shop') this.shop.paint(this.time);
  };
}
