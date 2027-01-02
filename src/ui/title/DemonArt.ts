import { titleConfig } from '../../data';
import { el } from '../dom';
import { loadImage } from './gl';
import demon from './images/demon.webp';

const { width, height, frames, columns, frameMs } = titleConfig;
/** Lugar dos olhos no desenho. Na abertura eles acendem antes do resto. */
const EYES = { x: 105, y: 58, width: 40, height: 16 };
const EMBER_COLORS = ['#ffb020', '#ff6a00', '#c83000'];

interface Ember {
  x: number;
  speed: number;
  phase: number;
  sway: number;
  color: string;
}

/** O demônio da tela de início: o GIF do dono, quadro por quadro, e por cima só brasas e o escuro da abertura. */
export class DemonArt {
  private readonly canvas = pixels('title-demon');
  private readonly over = pixels('title-embers');
  readonly element = el('div', 'title-art', this.canvas, this.over);
  private readonly embers: Ember[] = Array.from({ length: titleConfig.embers }, (_, i) => ({
    x: Math.random() * width,
    speed: 12 + Math.random() * 26,
    phase: Math.random() * height,
    sway: 1 + Math.random() * 4,
    color: EMBER_COLORS[i % EMBER_COLORS.length]!,
  }));
  private sheet: HTMLImageElement | null = null;
  private running = false;
  private request = 0;
  private last = 0;
  private time = 0;
  private shown = -1;

  constructor() {
    void loadImage(demon).then((image) => (this.sheet = image));
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.request = requestAnimationFrame(this.draw);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.request);
  }

  /** Escurece o demônio e deixa as brasas, para a escolha de mundo. */
  showMist(visible: boolean): void {
    this.element.classList.toggle('is-misty', visible);
  }

  private readonly draw = (now: number): void => {
    if (!this.running) return;
    this.request = requestAnimationFrame(this.draw);
    const elapsed = this.last ? Math.min(now - this.last, 100) : 0;
    this.last = now;
    if (!this.sheet) return;
    this.time += elapsed / 1000;
    const frame = Math.floor((this.time * 1000) / frameMs) % frames;
    if (frame === this.shown) return;
    this.shown = frame;
    const context = this.canvas.getContext('2d')!;
    const [x, y] = [(frame % columns) * width, Math.floor(frame / columns) * height];
    context.drawImage(this.sheet, x, y, width, height, 0, 0, width, height);
    this.drawOver(context);
  };

  private drawOver(art: CanvasRenderingContext2D): void {
    const context = this.over.getContext('2d')!;
    context.clearRect(0, 0, width, height);
    const dark = 1 - Math.max(0, this.time / titleConfig.introTime - 0.35) / 0.65;
    if (dark > 0) this.drawIntro(art, context, dark);
    for (const { x, speed, phase, sway, color } of this.embers) {
      const rise = (phase + this.time * speed) % (height + 10);
      context.globalAlpha = Math.min(1, (height - rise + 10) / 50) * (1 - Math.max(0, dark));
      context.fillStyle = color;
      context.fillRect(Math.round(x + Math.sin(this.time * 1.7 + phase) * sway), Math.round(height - rise), 1, 1);
    }
    context.globalAlpha = 1;
  }

  /** Começa no breu: primeiro só os olhos, depois o fogo. */
  private drawIntro(art: CanvasRenderingContext2D, context: CanvasRenderingContext2D, dark: number): void {
    context.fillStyle = `rgb(4 1 1 / ${dark})`;
    context.fillRect(0, 0, width, height);
    const eyes = art.getImageData(EYES.x, EYES.y, EYES.width, EYES.height);
    const light = Math.min(1, this.time / (titleConfig.introTime * 0.3));
    for (let i = 0; i < eyes.data.length; i += 4) {
      const isEye = eyes.data[i]! > 200 && eyes.data[i + 1]! > 120;
      if (!isEye) continue;
      const at = i / 4;
      context.fillStyle = `rgb(${eyes.data[i]} ${eyes.data[i + 1]} ${eyes.data[i + 2]} / ${light})`;
      context.fillRect(EYES.x + (at % EYES.width), EYES.y + Math.floor(at / EYES.width), 1, 1);
    }
  }
}

function pixels(name: string): HTMLCanvasElement {
  const canvas = el('canvas', name);
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
