import { el } from './dom';
import { canUseFullscreen, isFullscreen, toggleFullscreen } from './fullscreen';
import { Menu } from './Menu';

export class PauseScreen {
  readonly menu = new Menu();
  readonly element = el('section', 'screen pause', el('h2', 'screen-heading', 'Pausa'), this.menu.element);

  constructor(private readonly callbacks: { onResume: () => void; onQuit: () => void }) {
    document.addEventListener('fullscreenchange', () => this.refresh());
    this.refresh();
  }

  private refresh(): void {
    const { onResume, onQuit } = this.callbacks;
    this.menu.setItems([
      { label: 'Continuar', onSelect: onResume },
      ...(canUseFullscreen()
        ? [{ label: isFullscreen() ? 'Sair da tela cheia' : 'Tela cheia', onSelect: () => void toggleFullscreen() }]
        : []),
      { label: 'Voltar ao título', onSelect: onQuit },
    ]);
  }
}
