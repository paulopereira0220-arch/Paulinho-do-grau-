import type { Action } from '../input/actions';
import type { EventBus } from '../services/EventBus';
import { el } from './dom';
import { canUseFullscreen, isFullscreen, toggleFullscreen } from './fullscreen';
import { coinPicture } from './hero/coin';
import type { HeroTab } from './hero/HeroScreen';
import { PROFILE_ICON } from './hero/icons';
import { Menu, type MenuItem } from './Menu';
import logo from './title/images/logo.webp';
import { TitleArt } from './title/TitleArt';
import { WorldScreen } from './worlds/WorldScreen';

export interface TitleCallbacks {
  hasSave: () => boolean;
  /** Nome da sala onde o jogo foi salvo. */
  savedPlace: () => string | null;
  /** Marcas do save: dizem quais mundos já estão abertos. */
  savedFlags: () => readonly string[];
  /** Os dois recebem o mundo escolhido. */
  onContinue: (worldId: string) => void;
  onNewGame: (worldId: string) => void;
}

interface TitleOptions extends TitleCallbacks {
  /** Abre o perfil ou a loja. */
  onHero: (tab: HeroTab) => void;
}

const MARK =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 13' fill='none' stroke='#e8c98a'><path d='M0 6.5h6M20 6.5h6'/><path d='M13 1l5.5 5.5L13 12 7.5 6.5z'/><path d='M13 4.3l2.2 2.2L13 8.7l-2.2-2.2z' fill='#e8c98a'/></svg>";
/** Brasão: a espada entre os chifres. */
const CREST =
  "<svg viewBox='0 0 30 36' fill='#d9b979'><path d='M15 1l2 3-.9 1.3V11h5.4l1.5-1.6.6 3.3-7 1.1L16 29l-1 5-1-5-.6-15.2-7-1.1.6-3.3L8.500 11h5.400V5.300L13 4z'/><path d='M11.500 27C5 25.500.500 20 2 9c1.500 7 4.500 10.500 9.200 12.300zM18.500 27C25 25.500 29.500 20 28 9c-1.500 7-4.500 10.500-9.200 12.300z'/></svg>";

export class TitleScreen {
  private readonly menu = new Menu();
  readonly element: HTMLElement;
  private readonly art = new TitleArt();
  private readonly where = el('span', 'title-where');
  private readonly main = el('div', 'title-main');
  private readonly worlds: WorldScreen;

  constructor(
    bus: EventBus,
    private readonly callbacks: TitleOptions,
  ) {
    this.worlds = new WorldScreen(bus, () => this.showMain());
    const image = el('img', 'title-logo');
    image.src = logo;
    image.alt = 'Paulinho do Grau';
    const crest = el('span', 'title-crest');
    crest.innerHTML = CREST;
    this.main.append(
      el('div', 'title-badge', crest, el('p', 'title-who', 'PAULINHO', this.where)),
      el(
        'div',
        'title-center',
        el('h1', 'title-name', image),
        this.menu.element,
        el('p', 'title-motto', 'Toda lenda tem um começo'),
      ),
      el('nav', 'title-side', this.sideButton('Perfil', 'profile'), this.sideButton('Loja', 'shop')),
      el('p', 'version', `Versão ${__APP_VERSION__} (${__APP_BUILD__})`),
    );
    this.element = el('section', 'screen title', this.art.element, this.main, this.worlds.element);
    this.element.style.setProperty('--logo', `url(${logo})`);
    this.element.style.setProperty('--mark', `url("data:image/svg+xml,${encodeURIComponent(MARK)}")`);
    document.addEventListener('fullscreenchange', () => {
      if (!this.main.hidden) this.showMain();
    });
    document.addEventListener('visibilitychange', () => {
      if (this.element.hidden) return;
      if (document.hidden) this.art.stop();
      else this.art.start();
    });
  }

  /** Atalhos do canto: o perfil e a loja. */
  private sideButton(label: string, tab: HeroTab): HTMLElement {
    const icon = el('span', 'title-side-icon');
    if (tab === 'shop') icon.append(coinPicture());
    else icon.innerHTML = PROFILE_ICON;
    const button = el('button', 'title-side-button', icon, label);
    button.type = 'button';
    button.addEventListener('click', () => this.callbacks.onHero(tab));
    return button;
  }

  /** Com outra tela por cima, o quadro vivo descansa. */
  rest(resting: boolean): void {
    if (resting) this.art.stop();
    else this.art.start();
  }

  open(): void {
    this.showMain();
    this.art.start();
  }

  close(): void {
    this.art.stop();
  }

  handle(action: Action): void {
    if (this.main.hidden) this.worlds.handle(action);
    else this.menu.handle(action);
  }

  /** Saiu do jogo pelo portal de um chefe. `freed` é a marca do mundo que acabou de ser vencido. */
  arriveByPortal(flags: readonly string[], freed: string | null, note: string | null): void {
    this.main.hidden = true;
    this.art.showMist(true);
    if (freed) this.worlds.free(freed, flags, note, this.callbacks.onContinue);
    else this.worlds.open(flags, this.callbacks.onContinue);
  }

  /** Antes de jogar vem a escolha de mundo. O save só muda depois dela. */
  private chooseWorld(flags: readonly string[], onPick: (worldId: string) => void): void {
    this.main.hidden = true;
    this.art.showMist(true);
    this.worlds.open(flags, onPick);
  }

  private showMain(): void {
    this.worlds.close();
    this.main.hidden = false;
    this.art.showMist(false);
    const place = this.callbacks.savedPlace();
    this.where.textContent = place ?? 'Nova jornada';
    const items: MenuItem[] = [];
    if (this.callbacks.hasSave()) {
      items.push({
        label: 'Continuar',
        onSelect: () => this.chooseWorld(this.callbacks.savedFlags(), this.callbacks.onContinue),
      });
      items.push({ label: 'Novo jogo', onSelect: () => this.confirmNewGame() });
    } else {
      items.push({ label: 'Jogar', onSelect: () => this.chooseWorld([], this.callbacks.onNewGame) });
    }
    if (canUseFullscreen()) {
      items.push({
        label: isFullscreen() ? 'Sair da tela cheia' : 'Tela cheia',
        onSelect: () => void toggleFullscreen(),
      });
    }
    this.menu.setItems(items);
  }

  private confirmNewGame(): void {
    this.menu.setItems([
      { label: 'Voltar', onSelect: () => this.showMain() },
      { label: 'Apagar e começar', onSelect: () => this.chooseWorld([], this.callbacks.onNewGame) },
    ]);
  }
}
