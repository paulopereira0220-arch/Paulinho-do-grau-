import type { Services } from '../services';
import { DebugPanel } from './DebugPanel';
import { el } from './dom';
import { Hud } from './Hud';
import { MapScreen } from './MapScreen';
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
  private readonly map: MapScreen;
  private readonly mapButton = el('button', 'pause-button map-button', el('i', ''), el('i', ''), el('i', ''));
  private readonly hint = el('p', 'hint');
  private readonly fallen = el('p', 'fallen', 'Paulinho caiu');
  private readonly cinema = el('div', 'cinema', el('p', 'cinema-skip', 'Toque para pular'));
  private toastTimer = 0;
  private readonly endCinema: () => void;
  private mode: 'title' | 'game' = 'title';

  constructor(
    parent: HTMLElement,
    private readonly services: Services,
    callbacks: UiCallbacks,
    debug: boolean,
  ) {
    const { bus, pause } = services;
    this.title = new TitleScreen(bus, callbacks);
    this.pauseScreen = new PauseScreen({ onResume: () => pause.set('menu', false), onQuit: callbacks.onQuit });
    this.pauseButton.type = 'button';
    this.pauseButton.setAttribute('aria-label', 'Pausar');
    this.pauseButton.addEventListener('click', () => pause.set('menu', true));
    this.map = new MapScreen(services, () => pause.set('map', false));
    this.mapButton.type = 'button';
    this.mapButton.setAttribute('aria-label', 'Abrir o mapa');
    this.mapButton.addEventListener('click', () => pause.set('map', true));
    const rotate = el(
      'section',
      'screen rotate',
      el('div', 'rotate-phone'),
      el('p', 'rotate-text', 'Gire o celular para jogar deitado'),
    );
    this.hud = new Hud(bus);
    parent.append(
      this.hud.element,
      this.mapButton,
      this.pauseButton,
      this.hint,
      this.cinema,
      this.fallen,
      this.title.element,
      this.pauseScreen.element,
      this.map.element,
      this.toast,
      rotate,
    );
    if (debug) parent.append(new DebugPanel(services, callbacks.onTeleport).element);

    this.cinema.addEventListener('pointerdown', () => bus.emit('cinema:skip'));
    bus.on('cinema:start', () => parent.classList.add('is-cinema'));
    this.endCinema = () => parent.classList.remove('is-cinema');
    bus.on('pause:changed', () => this.refresh());
    bus.on('room:entered', ({ name }) => {
      this.endCinema();
      this.fallen.classList.remove('is-visible');
      this.showToast(name);
    });
    bus.on('notice', ({ text }) => this.showToast(text));
    bus.on('horde:wave', ({ wave, total }) => this.showToast(`Horda ${wave} de ${total}`));
    bus.on('player:fallen', () => this.fallen.classList.add('is-visible'));
    bus.on('hint:show', ({ text }) => {
      if (text) this.hint.textContent = text;
      this.hint.classList.toggle('is-visible', text !== null);
    });
    bus.on('room:unknown', ({ roomId }) => this.showToast(`A sala "${roomId}" não existe`));
    bus.on('input:pressed', ({ action }) => {
      if (pause.has('portrait')) return;
      if (this.mode === 'title') this.title.handle(action);
      else if (pause.has('map')) {
        if (action === 'map' || action === 'pause') pause.set('map', false);
      } else if (action === 'map' && !pause.has('menu')) pause.set('map', true);
      else if (action === 'pause') pause.set('menu', !pause.has('menu'));
      else if (pause.has('menu')) this.pauseScreen.menu.handle(action);
    });
  }

  show(mode: 'title' | 'game'): void {
    this.mode = mode;
    this.endCinema();
    if (mode === 'title') this.title.open();
    else this.title.close();
    this.refresh();
  }

  /** Título já aberto, direto na escolha de mundo. */
  arriveByPortal(flags: readonly string[], freed: string | null, note: string | null): void {
    this.show('title');
    this.title.arriveByPortal(flags, freed, note);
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
    const covered = !playing || pause.has('menu') || pause.has('map');
    this.pauseButton.hidden = this.mapButton.hidden = covered;
    this.hint.hidden = this.fallen.hidden = covered;
    if (pause.has('map')) this.map.refresh();
    this.map.element.hidden = !(playing && pause.has('map'));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}
