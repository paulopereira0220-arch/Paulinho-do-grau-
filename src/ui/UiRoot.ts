import type { SwordId } from '../data';
import type { Services } from '../services';
import type { FilmId } from '../services/EventBus';
import { BlessingScreen } from './blessings/BlessingScreen';
import { DebugPanel } from './DebugPanel';
import { writeInBlood } from './bloodText';
import { el } from './dom';
import { HeroScreen, type HeroPick, type HeroTab } from './hero/HeroScreen';
import { Hud } from './Hud';
import { MapScreen } from './MapScreen';
import { RingWon } from './rings/RingWon';
import { PauseScreen } from './PauseScreen';
import { FilmPlayer } from './film/FilmPlayer';
import { TalkPanel } from './talk/TalkPanel';
import { swordById } from '../weapons/swords';
import { TitleScreen, type TitleCallbacks } from './TitleScreen';

const TOAST_MS = 2200;
/** Avisos compridos ficam mais tempo, por letra. */
const TOAST_LETTER_MS = 45;
/** Duas espadas cruzadas. */
const BAG =
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 2h4l8.500 9.500-2 2L4 5.500zM21 2h-4l-4 4.500 2 2L20 5.500zM10.500 11.500l2 2L9 17l1.500 1.500-1.500 1.500-2-2-3 3.500L2.500 20 6 17l-2-2 1.500-1.500L7 15zM15.500 13.500l-2 2L15 17l-1.500 1.500 1.500 1.500 2-2 3 3.500 1.500-1.500L18 17l2-2-1.500-1.500L17 15z"/></svg>';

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
  private readonly hero: HeroScreen;
  private readonly blessing: BlessingScreen;
  private readonly talk: TalkPanel;
  private readonly film: FilmPlayer;
  private readonly ringWon: RingWon;
  private readonly bagButton = el('button', 'pause-button bag-button');
  /** Nome do golpe especial, que aparece quando ele sai. */
  private readonly special = el('p', 'special-name');
  private readonly hint = el('p', 'hint');
  private readonly fallen = el('p', 'fallen');
  private readonly skip = el('p', 'cinema-skip');
  private readonly cinema = el('div', 'cinema', this.skip);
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
    writeInBlood(this.fallen, 'Paulinho caiu');
    writeInBlood(this.skip, 'Toque para pular');
    this.hero = new HeroScreen(services, () => this.closeHero());
    this.blessing = new BlessingScreen(services);
    this.talk = new TalkPanel(services);
    this.film = new FilmPlayer(services);
    this.title = new TitleScreen(bus, { ...callbacks, onHeroes: (pick) => this.openHero('heroes', pick) });
    this.pauseScreen = new PauseScreen({
      onResume: () => pause.set('menu', false),
      onShop: () => this.openHero('shop'),
      onProfile: () => this.openHero('profile'),
      onQuit: callbacks.onQuit,
    });
    this.bagButton.type = 'button';
    this.bagButton.setAttribute('aria-label', 'Perfil e espadas');
    this.bagButton.innerHTML = BAG;
    this.bagButton.addEventListener('click', () => this.openHero('profile'));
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
    this.ringWon = new RingWon(bus);
    parent.append(
      this.hud.element,
      this.mapButton,
      this.bagButton,
      this.pauseButton,
      this.hint,
      this.special,
      this.ringWon.element,
      this.cinema,
      this.fallen,
      this.title.element,
      this.pauseScreen.element,
      this.map.element,
      this.hero.element,
      this.blessing.element,
      this.talk.element,
      this.film.element,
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
    bus.on('special:cast', ({ id }) => this.showSpecial(id));
    bus.on('blessing:offered', ({ shrine, choices }) => {
      if (this.mode === 'game') this.blessing.open(shrine, choices);
    });
    bus.on('artifact:stirred', ({ id }) => {
      if (id === 'candle') this.showToast('A vela salvou você. Ela acende de novo no altar');
    });
    bus.on('npc:talk', ({ lines }) => this.talk.open(lines));
    bus.on('film:prepare', ({ film }) => void this.film.prepare(film).catch(() => undefined));
    bus.on('film:play', ({ film }) => this.film.open(film));
    bus.on('relic:taken', ({ health }) => this.showToast(`Coração do santo: vida máxima ${health}`));
    bus.on('notice', ({ text }) => this.showToast(text));
    bus.on('horde:wave', ({ wave, total }) => this.showToast(`Horda ${wave} de ${total}`));
    bus.on('player:fallen', () => {
      this.hint.classList.remove('is-visible');
      this.fallen.classList.add('is-visible');
    });
    bus.on('hint:show', ({ text }) => {
      if (text) writeInBlood(this.hint, text);
      this.hint.classList.toggle('is-visible', text !== null);
    });
    bus.on('room:unknown', ({ roomId }) => this.showToast(`A sala "${roomId}" não existe`));
    bus.on('input:pressed', ({ action }) => {
      if (pause.has('portrait')) return;
      if (this.film.isOpen) {
        this.film.askToSkip();
        return;
      }
      if (this.hero.isOpen) {
        if (action === 'pause') this.closeHero();
        else if (action === 'jump' || action === 'attack') this.hero.confirm();
      } else if (this.blessing.isOpen) this.blessing.handle(action);
      else if (this.talk.isOpen) this.talk.handle(action);
      else if (this.mode === 'title') this.title.handle(action);
      else if (pause.has('map')) {
        if (action === 'map' || action === 'pause') pause.set('map', false);
      } else if (action === 'map' && !pause.has('menu')) pause.set('map', true);
      else if (action === 'pause') pause.set('menu', !pause.has('menu'));
      else if (pause.has('menu')) this.pauseScreen.menu.handle(action);
    });
  }

  private openHero(tab: HeroTab, pick: HeroPick | null = null): void {
    this.hero.open(tab, pick);
    if (this.mode === 'game') this.services.pause.set('hero', true);
    else this.title.rest(true);
    this.refresh();
  }

  private closeHero(): void {
    this.hero.close();
    this.services.pause.set('hero', false);
    if (this.mode === 'title') this.title.rest(false);
    this.refresh();
  }

  private showSpecial(id: SwordId): void {
    const { special, colors } = swordById(id);
    this.special.textContent = special.name;
    this.special.style.setProperty('--tone', colors.main);
    this.special.classList.remove('is-visible');
    void this.special.offsetWidth;
    this.special.classList.add('is-visible');
  }

  show(mode: 'title' | 'game'): void {
    this.mode = mode;
    this.hero.close();
    this.blessing.close();
    this.talk.close();
    this.film.close();
    this.ringWon.hide();
    this.endCinema();
    if (mode === 'title') this.title.open();
    else this.title.close();
    this.refresh();
  }

  /** Título já aberto, direto na escolha de mundo, com um filme antes se houver. */
  arriveByPortal(flags: readonly string[], freed: string | null, note: string | null, film: FilmId | null): void {
    this.show('title');
    const arrive = () => this.title.arriveByPortal(flags, freed, note);
    if (film) this.film.open(film, arrive);
    else arrive();
  }

  showToast(text: string): void {
    writeInBlood(this.toast, text);
    this.toast.classList.add('is-visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(
      () => this.toast.classList.remove('is-visible'),
      Math.max(TOAST_MS, text.length * TOAST_LETTER_MS),
    );
  }

  private refresh(): void {
    const { pause } = this.services;
    const playing = this.mode === 'game';
    this.title.element.hidden = playing;
    this.pauseScreen.element.hidden = !(playing && pause.has('menu'));
    this.hud.element.hidden = !playing;
    const covered =
      !playing || pause.has('menu') || pause.has('map') || this.hero.isOpen || this.blessing.isOpen || this.talk.isOpen;
    this.pauseButton.hidden = this.mapButton.hidden = this.bagButton.hidden = covered;
    this.hint.hidden = this.fallen.hidden = covered;
    this.map.element.hidden = !(playing && pause.has('map'));
    if (!this.map.element.hidden) this.map.refresh();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
}
