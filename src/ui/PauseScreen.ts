import { el } from './dom';
import { canUseFullscreen, isFullscreen, toggleFullscreen } from './fullscreen';
import { Menu } from './Menu';

export class PauseScreen {
  readonly menu = new Menu();
  readonly element = el('section', 'screen pause', el('h2', 'screen-heading', 'Pausa'), this.menu.element);

  constructor(
    private readonly callbacks: { onResume: () => void; onShop: () => void; onProfile: () => void; onQuit: () => void },
  ) {
    document.addEventListener('fullscreenchange', () => this.refresh());
    this.refresh();
  }

  private refresh(): void {
    const { onResume, onShop, onProfile, onQuit } = this.callbacks;
    this.menu.setItems([
      { label: 'Continuar', onSelect: onResume },
      { label: 'Perfil e espadas', onSelect: onProfile },
      { label: 'Loja', onSelect: onShop },
      ...(canUseFullscreen()
        ? [{ label: isFullscreen() ? 'Sair da tela cheia' : 'Tela cheia', onSelect: () => void toggleFullscreen() }]
        : []),
      { label: 'Voltar ao título', onSelect: onQuit },
    ]);
  }
}
