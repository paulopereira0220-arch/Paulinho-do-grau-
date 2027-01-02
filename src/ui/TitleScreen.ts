import type { Action } from '../input/actions';
import type { EventBus } from '../services/EventBus';
import { el } from './dom';
import { canUseFullscreen, isFullscreen, toggleFullscreen } from './fullscreen';
import type { HeroPick } from './hero/HeroScreen';
import { Menu, type MenuItem } from './Menu';
import { DemonArt } from './title/DemonArt';
import logo from './title/images/logo.webp';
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
  /** Abre a escolha de herói, que vem antes da escolha de mundo. */
  onHeroes: (pick: HeroPick) => void;
}

/** Tela de início: o nome do jogo, o menu e o demônio atrás. Depois dela vêm o herói e o mundo. */
export class TitleScreen {
  private readonly menu = new Menu();
  readonly element: HTMLElement;
  private readonly art = new DemonArt();
  private readonly where = el('span', 'title-where');
  private readonly main = el('div', 'title-main');
  private readonly worlds: WorldScreen;
  /** Para onde o "Voltar" da escolha de mundo leva. */
  private goBack = (): void => this.showMain();

  constructor(
    bus: EventBus,
    private readonly callbacks: TitleOptions,
  ) {
    this.worlds = new WorldScreen(bus, () => this.goBack());
    const image = el('img', 'title-logo');
    image.src = logo;
    image.alt = 'Paulinho do Grau';
    this.main.append(
      el('h1', 'title-name', image),
      this.menu.element,
      el('p', 'version', this.where, `Versão ${__APP_VERSION__} (${__APP_BUILD__})`),
    );
    this.element = el('section', 'screen title', this.art.element, this.main, this.worlds.element);
    this.element.style.setProperty('--logo', `url(${logo})`);
    document.addEventListener('fullscreenchange', () => {
      if (!this.main.hidden) this.showMain();
    });
    document.addEventListener('visibilitychange', () => {
      if (this.element.hidden) return;
      if (document.hidden) this.art.stop();
      else this.art.start();
    });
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
    this.goBack = () => this.showMain();
    if (freed) this.worlds.free(freed, flags, note, this.callbacks.onContinue);
    else this.worlds.open(flags, this.callbacks.onContinue);
  }

  /** Antes de jogar vêm o herói e o mundo. O save só muda depois deles. */
  private chooseHero(fresh: boolean): void {
    const { savedFlags, onContinue, onNewGame } = this.callbacks;
    this.showMain();
    this.callbacks.onHeroes({
      fresh,
      onPick: () => {
        this.main.hidden = true;
        this.art.showMist(true);
        this.goBack = () => this.chooseHero(fresh);
        this.worlds.open(fresh ? [] : savedFlags(), fresh ? onNewGame : onContinue);
      },
    });
  }

  private showMain(): void {
    this.worlds.close();
    this.main.hidden = false;
    this.art.showMist(false);
    const place = this.callbacks.savedPlace();
    this.where.textContent = place ? `Salvo em: ${place}` : '';
    const items: MenuItem[] = [];
    if (this.callbacks.hasSave()) {
      items.push({ label: 'Continuar', onSelect: () => this.chooseHero(false) });
      items.push({ label: 'Novo jogo', onSelect: () => this.confirmNewGame() });
    } else {
      items.push({ label: 'Jogar', onSelect: () => this.chooseHero(true) });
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
      { label: 'Apagar e começar', onSelect: () => this.chooseHero(true) },
    ]);
  }
}
