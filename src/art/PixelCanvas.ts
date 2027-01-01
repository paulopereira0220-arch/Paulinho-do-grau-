export type Point = readonly [x: number, y: number];
/** Cor única ou uma conta que escolhe a cor de cada pixel: é o que dá textura à pedra e à casca. */
export type Paint = string | ((x: number, y: number) => string);

/** Cor '#rrggbb' no formato de um pixel da imagem (ABGR). */
function toPixel(color: string): number {
  const value = parseInt(color.slice(1), 16);
  return (0xff000000 | ((value & 0xff) << 16) | (value & 0xff00) | (value >> 16)) >>> 0;
}

/** Tela de desenho em pixel art: nada de bordas borradas, só pixels inteiros. */
export class PixelCanvas {
  readonly data: Uint32Array;
  private readonly palette = new Map<string, number>();

  constructor(
    readonly width: number,
    readonly height: number,
    /** Ponto (0, 0) do desenho dentro da imagem. */
    private readonly originX = 0,
    private readonly originY = 0,
  ) {
    this.data = new Uint32Array(width * height);
  }

  set(x: number, y: number, color: string): void {
    const px = Math.round(x + this.originX);
    const py = Math.round(y + this.originY);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    this.data[py * this.width + px] = this.pixel(color);
  }

  /** Já há desenho neste ponto? */
  has(x: number, y: number): boolean {
    const px = Math.round(x + this.originX);
    const py = Math.round(y + this.originY);
    return px >= 0 && py >= 0 && px < this.width && py < this.height && this.data[py * this.width + px] !== 0;
  }

  rect(x: number, y: number, width: number, height: number, color: string): void {
    for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) this.set(x + dx, y + dy, color);
  }

  polygon(points: readonly Point[], paint: Paint): void {
    const ys = points.map(([, y]) => y);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const crossings: number[] = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length]!;
        if (y1 <= y !== y2 <= y) crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      });
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        for (let x = Math.round(crossings[i]!); x <= Math.round(crossings[i + 1]!); x++) {
          this.set(x, y, typeof paint === 'string' ? paint : paint(x, y));
        }
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    for (let y = Math.floor(-ry); y <= ry; y++) {
      for (let x = Math.floor(-rx); x <= rx; x++) {
        if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) this.set(cx + x, cy + y, color);
      }
    }
  }

  /** Mancha que só pinta por cima do que já foi desenhado: sangue, ferrugem, gelo. */
  stain(cx: number, cy: number, rx: number, ry: number, color: string): void {
    for (let y = Math.floor(-ry); y <= ry; y++) {
      for (let x = Math.floor(-rx); x <= rx; x++) {
        if ((x / rx) ** 2 + (y / ry) ** 2 > 1) continue;
        const px = Math.round(cx + x + this.originX);
        const py = Math.round(cy + y + this.originY);
        if (px < 0 || py < 0 || px >= this.width || py >= this.height || !this.data[py * this.width + px]) continue;
        this.data[py * this.width + px] = this.pixel(color);
      }
    }
  }

  /** Traço que pode afinar do começo ao fim: braços, pernas, chifres e galhos. */
  stroke([x1, y1]: Point, [x2, y2]: Point, startWidth: number, endWidth: number, color: string): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 1.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const radius = (startWidth + (endWidth - startWidth) * t) / 2;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      if (radius <= 0.75) this.set(x, y, color);
      else this.ellipse(x, y, radius, radius, color);
    }
  }

  /** Sequência de traços que afina ao longo do caminho inteiro. */
  path(points: readonly Point[], startWidth: number, endWidth: number, color: string): void {
    const parts = points.length - 1;
    for (let i = 0; i < parts; i++) {
      const width = (index: number) => startWidth + ((endWidth - startWidth) * index) / parts;
      this.stroke(points[i]!, points[i + 1]!, width(i), width(i + 1), color);
    }
  }

  /** Contorno de 1 pixel por fora. A cor clara fica do lado de onde vem a luz (em cima e à esquerda). */
  outline(lit: string, shade: string): void {
    const source = this.data.slice();
    const filled = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < this.width && y < this.height && source[y * this.width + x] !== 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (filled(x, y)) continue;
        if (filled(x, y + 1) || filled(x + 1, y)) this.data[y * this.width + x] = this.pixel(lit);
        else if (filled(x - 1, y) || filled(x, y - 1)) this.data[y * this.width + x] = this.pixel(shade);
      }
    }
  }

  drawTo(context: CanvasRenderingContext2D, x: number, y: number): void {
    const image = new ImageData(new Uint8ClampedArray(this.data.buffer as ArrayBuffer), this.width, this.height);
    context.putImageData(image, x, y);
  }

  private pixel(color: string): number {
    let value = this.palette.get(color);
    if (value === undefined) this.palette.set(color, (value = toPixel(color)));
    return value;
  }
}
