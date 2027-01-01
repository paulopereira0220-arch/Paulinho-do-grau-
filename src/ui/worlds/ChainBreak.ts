import type { WorldConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { bloodLine } from '../bloodText';
import { el } from '../dom';
import { breakChains, CHAINS_SIZE, type ChainPiece } from './brokenChains';

/** Segundos de cada puxão, e a hora em que tudo arrebenta. */
const PULLS = [1, 1.65, 2.2] as const;
const BREAK = 2.75;
/** Antes disto, um toque não pula: dá tempo de ver a corrente quebrar. */
const CAN_SKIP = BREAK + 0.9;
const END = BREAK + 4;
const GRAVITY = 1500;

interface Flying extends ChainPiece {
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

/** Cena do portal: o emblema do próximo mundo estica as correntes três vezes e as arrebenta. */
export class ChainBreak {
  private readonly canvas = el('canvas', 'freed-canvas');
  private readonly picture = el('img', 'world-picture');
  private readonly emblem: HTMLElement;
  readonly element: HTMLElement;
  private pieces: Flying[] = [];
  private sparks: Spark[] = [];
  private time = 0;
  private last = 0;
  private frame = 0;
  private finished = false;

  constructor(
    private readonly bus: EventBus,
    world: WorldConfig,
    image: string,
    chains: string,
    note: string | null,
    private readonly onEnd: () => void,
  ) {
    this.picture.src = image;
    this.picture.alt = '';
    this.emblem = el('div', `freed-emblem world-${world.emblem}`, this.picture, el('span', 'world-name', world.name));
    const text = el(
      'div',
      'freed-text',
      bloodLine('freed-small', 'As correntes se quebraram'),
      bloodLine('freed-big', `${world.name} desbloqueado`),
    );
    if (note) text.append(bloodLine('freed-small', note));
    this.element = el('div', 'freed', el('i', 'freed-flash'), this.emblem, this.canvas, text);
    this.element.addEventListener('click', () => this.skip());
    const sheet = el('img', '');
    sheet.src = chains;
    void Promise.allSettled([sheet.decode(), this.picture.decode()]).then(() => {
      if (this.finished) return;
      this.pieces = breakChains(sheet).map((piece) => ({ ...piece, dx: 0, dy: 0, vx: 0, vy: 0, angle: 0, spin: 0 }));
      this.element.classList.add('is-ready');
      this.last = performance.now();
      this.frame = requestAnimationFrame((now) => this.tick(now));
    });
  }

  /** Só vale depois de as correntes caírem. */
  skip(): void {
    if (this.time >= CAN_SKIP) this.finish();
  }

  stop(): void {
    this.finished = true;
    cancelAnimationFrame(this.frame);
    this.element.remove();
  }

  private finish(): void {
    if (this.finished) return;
    this.stop();
    this.onEnd();
  }

  private tick(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const before = this.time;
    this.time += dt;
    PULLS.forEach((at, index) => {
      if (before < at && this.time >= at) this.pull(index);
    });
    if (before < BREAK && this.time >= BREAK) this.explode();
    if (this.time >= END) return this.finish();
    this.move(dt);
    this.draw();
    this.frame = requestAnimationFrame((next) => this.tick(next));
  }

  private pull(index: number): void {
    this.bus.emit('chains:strained');
    for (const piece of this.pieces) if (Math.random() < 0.3 + index * 0.25) this.spray(piece, 3 + index * 2, 260);
  }

  private explode(): void {
    this.bus.emit('chains:broken');
    this.element.classList.add('is-broken');
    for (const piece of this.pieces) {
      const [x, y] = [piece.centerX - CHAINS_SIZE / 2, piece.centerY - CHAINS_SIZE / 2];
      const distance = Math.hypot(x, y) || 1;
      const power = 420 + Math.random() * 480;
      piece.vx = piece.isLock ? (x < 0 ? -210 : 210) : (x / distance) * power;
      piece.vy = piece.isLock ? -330 : (y / distance) * power * 0.7 - 330;
      piece.spin = (Math.random() - 0.5) * (piece.isLock ? 5 : 16);
      this.spray(piece, 7, 720);
    }
  }

  private spray({ centerX, centerY }: ChainPiece, count: number, power: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.25 + Math.random() * 0.75);
      const [vx, vy] = [Math.cos(angle) * speed, Math.sin(angle) * speed - 120];
      const life = 0.35 + Math.random() * 0.6;
      this.sparks.push({ x: centerX, y: centerY, vx, vy, life, size: 2 + Math.random() * 4 });
    }
  }

  private move(dt: number): void {
    for (const spark of this.sparks) {
      spark.life -= dt;
      spark.vy += GRAVITY * 0.6 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    }
    this.sparks = this.sparks.filter(({ life }) => life > 0);
    if (this.time < BREAK) return;
    for (const piece of this.pieces) {
      piece.vy += GRAVITY * dt;
      piece.dx += piece.vx * dt;
      piece.dy += piece.vy * dt;
      piece.angle += piece.spin * dt;
    }
  }

  /** Quanto as correntes estão esticadas agora: sobe em cada puxão e relaxa. */
  private get strain(): number {
    const pull = PULLS.findLast((at) => this.time >= at);
    if (pull === undefined || this.time >= BREAK) return 0;
    return Math.exp(-(this.time - pull) * 5) * (0.5 + PULLS.indexOf(pull) * 0.25);
  }

  private draw(): void {
    const { canvas, emblem, element, strain, time } = this;
    const ratio = Math.min(2, window.devicePixelRatio);
    const [width, height] = [element.clientWidth * ratio, element.clientHeight * ratio];
    if (canvas.width !== Math.round(width) || canvas.height !== Math.round(height)) {
      canvas.width = Math.round(width);
      canvas.height = Math.round(height);
    }
    const shake = strain * 9;
    emblem.style.translate = `${(Math.random() - 0.5) * shake}px ${(Math.random() - 0.5) * shake}px`;
    const context = canvas.getContext('2d')!;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    // As correntes ficam sobre o emblema na mesma posição da tela de escolha.
    const scale = (emblem.clientWidth * 0.92 * ratio) / CHAINS_SIZE;
    const left = (emblem.offsetLeft - emblem.clientWidth * 0.46) * ratio;
    const top = (emblem.offsetTop + emblem.clientHeight * 0.27) * ratio;
    context.setTransform(scale, 0, 0, scale, left, top);
    context.globalAlpha = Math.min(1, Math.max(0, (time - 0.25) * 3));
    for (const piece of this.pieces) {
      // Esticada, cada parte se afasta do centro e treme.
      const pullX =
        ((piece.centerX - CHAINS_SIZE / 2) / CHAINS_SIZE) * strain * 46 + (Math.random() - 0.5) * strain * 12;
      const pullY =
        ((piece.centerY - CHAINS_SIZE / 2) / CHAINS_SIZE) * strain * 30 + (Math.random() - 0.5) * strain * 12;
      context.save();
      context.translate(piece.centerX + piece.dx + pullX, piece.centerY + piece.dy + pullY);
      context.rotate(piece.angle);
      context.drawImage(piece.image, piece.x - piece.centerX, piece.y - piece.centerY);
      context.restore();
    }
    context.globalCompositeOperation = 'lighter';
    // O ferro esquenta nos puxões.
    if (strain > 0.02) {
      const heat = context.createRadialGradient(300, 300, 10, 300, 300, 330);
      heat.addColorStop(0, `rgba(255, 150, 40, ${strain * 0.6})`);
      heat.addColorStop(1, 'rgba(255, 60, 10, 0)');
      context.fillStyle = heat;
      context.fillRect(-60, -60, 720, 720);
    }
    for (const { x, y, vx, vy, life, size } of this.sparks) {
      context.strokeStyle = life > 0.4 ? '#ffe9a8' : '#ff8a2a';
      context.globalAlpha = Math.min(1, life * 3);
      context.lineWidth = size;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - vx * 0.03, y - vy * 0.03);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  }
}
