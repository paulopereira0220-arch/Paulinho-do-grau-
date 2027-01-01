import { el } from './dom';
import { canUseFullscreen, isFullscreen, toggleFullscreen } from './fullscreen';
import { Menu, type MenuItem } from './Menu';

export interface TitleCallbacks {
  hasSave: () => boolean;
  onContinue: () => void;
  onNewGame: () => void;
}

export class TitleScreen {
  readonly menu = new Menu();
  readonly element: HTMLElement;

  constructor(private readonly callbacks: TitleCallbacks) {
    this.element = el(
      'section',
      'screen title',
      el('h1', 'title-name', 'Paulinho', el('span', 'title-small', 'do'), 'Grau'),
      this.menu.element,
      el('p', 'version', `Versão ${__APP_VERSION__} (${__APP_BUILD__})`),
    );
    document.addEventListener('fullscreenchange', () => this.showMain());
  }

  showMain(): void {
    const items: MenuItem[] = [];
    if (this.callbacks.hasSave()) {
      items.push({ label: 'Continuar', onSelect: this.callbacks.onContinue });
      items.push({ label: 'Novo jogo', onSelect: () => this.confirmNewGame() });
    } else {
      items.push({ label: 'Jogar', onSelect: this.callbacks.onNewGame });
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
      { label: 'Apagar progresso e começar', onSelect: this.callbacks.onNewGame },
    ]);
  }
}
