import type { Services } from '../services';
import { DebugPanel } from './DebugPanel';
import { el } from './dom';
import { Hud } from './Hud';
import { PauseScreen } from './PauseScreen';
import { TitleScreen, type TitleCallbacks } from './TitleScreen';

const TOAST_MS = 2200;

export interface UiCallbacks extends TitleCallbacks {
  onQuit: () => void;
  onTeleport: (roomId: string) => void;
}

/** Interface por cima do jogo. Fala com o resto só por eventos e pelos serviços. */
export class UiRoot {
  private readonly title: TitleScreen;
  private readonly pauseScreen: PauseScreen;
  private readonly pauseButton = el('button', 'pause-button', el('i', ''), el('i', ''));
  private readonly hud: Hud;
  private readonly toast = el('p', 'toast');
  private toastTimer = 0;
  private mode: 'title' | 'game' = 'title';

  constructor(
    parent: HTMLElement,
    private readonly services: Services,
    callbacks: UiCallbacks,
    debug: boolean,
  ) {
    const { bus, pause } = services;
    this.title = new TitleScreen(callbacks);
    this.pauseScreen = new PauseScreen({ onResume: () => pause.set('menu', false), onQuit: callbacks.onQuit });
    this.pauseButton.type = 'button';
    this.pauseButton.setAttribute('aria-label', 'Pausar');
    this.pauseButton.addEventListener('click', () => pause.set('menu', true));
    const rotate = el(
      'section',
      'screen rotate',
      el('div', 'rotate-phone'),
      el('p', 'rotate-text', 'Gire o celular para jogar deitado'),
    );
    this.hud = new Hud(bus);
    parent.append(this.hud.element, this.pauseButton, this.title.element, this.pauseScreen.element, this.toast, rotate);
    if (debug) parent.append(new DebugPanel(services, callbacks.onTeleport).element);

    bus.on('pause:changed', () => this.refresh());
    bus.on('room:entered', ({ name }) => this.showToast(name));
    bus.on('room:unknown', ({ roomId }) => this.showToast(`A sala "${roomId}" não existe`));
    bus.on('input:pressed', ({ action }) => {
      if (pause.has('portrait')) return;
      if (this.mode === 'title') this.title.menu.handle(action);
      else if (action === 'pause') pause.set('menu', !pause.has('menu'));
      else if (pause.has('menu')) this.pauseScreen.menu.handle(action);
    });
  }

  show(mode: 'title' | 'game'): void {
    this.mode = mode;
    if (mode === 'title') this.title.showMain();
    this.refresh();
  }

  showToast(text: string): void {
    this.toast.textContent = text;
    this.toast.classList.add('is-visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('is-visible'), TOAST_MS);
  }

  private refresh(): void {
    const { pause } = this.services;
    const playing = this.mode === 'game';
    this.title.element.hidden = playing;
    this.pauseScreen.element.hidden = !(playing && pause.has('menu'));
    this.hud.element.hidden = !playing;
    this.pauseButton.hidden = !playing || pause.has('menu');
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}
