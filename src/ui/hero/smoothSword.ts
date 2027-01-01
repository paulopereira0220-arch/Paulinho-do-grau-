import type { SwordId } from '../../data';
import { paintSword, SWORD_FRAME } from '../../weapons/swordArt';

/** Duas cores mais parecidas do que isto contam como a mesma. */
const ALIKE = 48;

/**
 * A espada em pixels vira um desenho grande de contornos lisos, para combinar com o Paulinho pintado.
 * Os quadros ficam prontos na primeira vez e servem enquanto a espada não muda.
 */
export class SmoothSword {
  private readonly small = document.createElement('canvas');
  private frames = new Map<number, ImageData>();
  private id: SwordId = 'shadow';

  constructor() {
    Object.assign(this.small, { width: SWORD_FRAME.width, height: SWORD_FRAME.height });
    // Os pixels são lidos de volta: avisar antes deixa a leitura rápida.
    this.small.getContext('2d', { willReadFrequently: true });
  }

  show(id: SwordId): void {
    if (id === this.id) return;
    this.id = id;
    this.frames.clear();
  }

  frame(index: number): ImageData {
    let frame = this.frames.get(index);
    if (!frame) {
      paintSword(this.small, this.id, index);
      const { width, height } = SWORD_FRAME;
      const { data } = this.small.getContext('2d')!.getImageData(0, 0, width, height);
      const large = double(double({ data, width, height }));
      frame = new ImageData(large.data as Uint8ClampedArray<ArrayBuffer>, large.width, large.height);
      this.frames.set(index, frame);
    }
    return frame;
  }
}

interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Dobra o tamanho arredondando os degraus das diagonais (o método é conhecido como Scale2x). */
export function double({ data, width, height }: Pixels): Pixels {
  const source = new Uint32Array(data.buffer, data.byteOffset, width * height);
  const large = new Uint32Array(source.length * 4);
  const alike = (a: number, b: number) => {
    if (a === b) return true;
    let gap = 0;
    for (let shift = 0; shift < 32; shift += 8) gap += Math.abs(((a >>> shift) & 255) - ((b >>> shift) & 255));
    return gap < ALIKE;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      const middle = source[at]!;
      const up = y > 0 ? source[at - width]! : middle;
      const down = y < height - 1 ? source[at + width]! : middle;
      const left = x > 0 ? source[at - 1]! : middle;
      const right = x < width - 1 ? source[at + 1]! : middle;
      const corner = !alike(up, down) && !alike(left, right);
      const to = y * 2 * width * 2 + x * 2;
      large[to] = corner && alike(left, up) ? left : middle;
      large[to + 1] = corner && alike(up, right) ? right : middle;
      large[to + width * 2] = corner && alike(left, down) ? left : middle;
      large[to + width * 2 + 1] = corner && alike(down, right) ? right : middle;
    }
  }
  return { data: new Uint8ClampedArray(large.buffer), width: width * 2, height: height * 2 };
}
