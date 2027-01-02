import type { FilmId } from '../../services/EventBus';
import type { Services } from '../../services';
import { writeInBlood } from '../bloodText';
import { el } from '../dom';
import './film.css';
import absoluteHellMp4 from './videos/absoluteHell.mp4';
import absoluteHellWebm from './videos/absoluteHell.webm';
import hornedDemonMp4 from './videos/hornedDemon.mp4';
import hornedDemonWebm from './videos/hornedDemon.webm';
import metamorphosisMp4 from './videos/metamorphosis.mp4';
import metamorphosisWebm from './videos/metamorphosis.webm';
import widowMp4 from './videos/widow.mp4';
import widowWebm from './videos/widow.webm';

/** Filmes do dono. O segundo formato é para navegadores que não abrem MP4. */
const FILMS: Record<FilmId, { mp4: string; webm: string }> = {
  hornedDemon: { mp4: hornedDemonMp4, webm: hornedDemonWebm },
  widow: { mp4: widowMp4, webm: widowWebm },
  absoluteHell: { mp4: absoluteHellMp4, webm: absoluteHellWebm },
  metamorphosis: { mp4: metamorphosisMp4, webm: metamorphosisWebm },
};
const VOLUME = 0.9;
/** Quem estava batendo sem parar não pula sem querer: os primeiros toques não contam, e pular pede dois. Em milissegundos. */
const GRACE = 600;
const CONFIRM = 2600;
/** Sem andar por este tempo, o filme desiste e a luta continua. */
const STUCK = 5000;
/** Quem chegou no chefe antes de o filme baixar espera no máximo isto. */
const PATIENCE = 12000;
/** O clarão vermelho do fim, que devolve a tela para a luta. */
const LEAVE = 650;
/** A luz que o filme joga nas laterais da tela: um quadro minúsculo, esticado. */
const GLOW = { width: 24, height: 16, every: 110 } as const;

/** Mostra um filme em tela cheia no meio da luta. Se ele falhar, o jogo segue como se ele tivesse acabado. */
export class FilmPlayer {
  readonly element: HTMLElement;
  private readonly video = el('video', 'film-video');
  private readonly glow = el('canvas', 'film-glow');
  private readonly skip = el('p', 'film-skip');
  private readonly ready = new Map<FilmId, Promise<string>>();
  private timer = 0;
  private openedAt = 0;
  private askedAt = -Infinity;
  private moved = { at: 0, time: 0 };
  private loaded = false;
  private onEnd: () => void = () => undefined;

  constructor(private readonly services: Services) {
    this.video.playsInline = true;
    this.video.preload = 'auto';
    this.video.volume = VOLUME;
    this.glow.width = GLOW.width;
    this.glow.height = GLOW.height;
    writeInBlood(this.skip, 'Toque de novo para pular');
    this.element = el('section', 'film', this.glow, this.video, this.skip);
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', () => this.askToSkip());
    this.video.addEventListener('ended', () => this.finish());
    this.video.addEventListener('error', () => this.loaded && this.finish());
    document.addEventListener('visibilitychange', () => {
      if (!this.isOpen) return;
      if (document.hidden) this.video.pause();
      else if (this.loaded) void this.start();
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden && !this.element.classList.contains('is-leaving');
  }

  /** Baixa antes da hora, para não travar no meio da luta. */
  prepare(film: FilmId): Promise<string> {
    const known = this.ready.get(film);
    if (known) return known;
    const { mp4, webm } = FILMS[film];
    const url = this.video.canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"') ? mp4 : webm;
    const loading = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`filme ${film}: ${response.status}`);
        return response.blob();
      })
      .then((blob) => URL.createObjectURL(blob));
    this.ready.set(film, loading);
    // Falhou (sem internet, por exemplo): na próxima vez tenta de novo.
    loading.catch(() => this.ready.delete(film));
    return loading;
  }

  /** `onEnd` roda quando o filme acaba, é pulado ou falha. */
  open(film: FilmId, onEnd: () => void = () => undefined): void {
    this.onEnd = onEnd;
    clearInterval(this.timer);
    this.services.pause.set('film', true);
    this.element.classList.remove('is-leaving', 'is-asking');
    this.element.classList.add('is-loading');
    this.eject();
    this.element.hidden = false;
    this.openedAt = performance.now();
    this.askedAt = -Infinity;
    this.moved = { at: this.openedAt, time: 0 };
    this.timer = window.setInterval(this.watch, GLOW.every);
    this.prepare(film)
      .then((url) => {
        if (!this.isOpen) return;
        this.loaded = true;
        this.moved = { at: performance.now(), time: 0 };
        this.element.classList.remove('is-loading');
        this.video.src = url;
        return this.start();
      })
      .catch(() => this.finish());
  }

  /** Fecha na hora, sem clarão: saiu da partida. */
  close(): void {
    clearInterval(this.timer);
    this.eject();
    this.element.hidden = true;
    this.services.pause.set('film', false);
  }

  askToSkip(): void {
    const now = performance.now();
    if (!this.isOpen || now - this.openedAt < GRACE) return;
    if (now - this.askedAt < CONFIRM) {
      this.finish();
      return;
    }
    this.askedAt = now;
    this.element.classList.add('is-asking');
  }

  /** Tira o filme da tela: o próximo não pode começar mostrando o fim deste. */
  private eject(): void {
    const { video } = this;
    this.loaded = false;
    video.pause();
    video.muted = false;
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    this.glow.getContext('2d')!.clearRect(0, 0, GLOW.width, GLOW.height);
  }

  /** Alguns navegadores só deixam tocar sem som. Melhor mudo do que nada. */
  private async start(): Promise<void> {
    try {
      await this.video.play();
    } catch {
      this.video.muted = true;
      await this.video.play().catch(() => this.finish());
    }
  }

  private finish(): void {
    if (!this.isOpen) return;
    clearInterval(this.timer);
    this.video.pause();
    this.element.classList.add('is-leaving');
    this.services.pause.set('film', false);
    this.onEnd();
    window.setTimeout(() => {
      if (!this.element.classList.contains('is-leaving')) return;
      this.element.hidden = true;
      this.eject();
    }, LEAVE);
  }

  private readonly watch = (): void => {
    const now = performance.now();
    const { video } = this;
    if (now - this.askedAt > CONFIRM) this.element.classList.remove('is-asking');
    if (video.currentTime !== this.moved.time || document.hidden) this.moved = { at: now, time: video.currentTime };
    else if (now - this.moved.at > (this.loaded ? STUCK : PATIENCE)) this.finish();
    if (video.readyState >= 2) this.glow.getContext('2d')!.drawImage(video, 0, 0, GLOW.width, GLOW.height);
  };
}
