import type { PixelCanvas } from '../art/PixelCanvas';

/** Um pedaço de corpo, desenhado em uma imagem do tamanho do corpo inteiro. */
export interface BodyPart {
  name: string;
  canvas: PixelCanvas;
  /** Meio do pedaço dentro da imagem. */
  pivot: { x: number; y: number };
  /** Metade da largura e da altura do pedaço. */
  half: { x: number; y: number };
}

export function bodyPart(name: string, canvas: PixelCanvas): BodyPart {
  let [left, top, right, bottom] = [canvas.width, canvas.height, 0, 0];
  canvas.data.forEach((value, i) => {
    if (!value) return;
    const [x, y] = [i % canvas.width, Math.floor(i / canvas.width)];
    [left, top] = [Math.min(left, x), Math.min(top, y)];
    [right, bottom] = [Math.max(right, x + 1), Math.max(bottom, y + 1)];
  });
  return {
    name,
    canvas,
    pivot: { x: (left + right) / 2, y: (top + bottom) / 2 },
    half: { x: (right - left) / 2, y: (bottom - top) / 2 },
  };
}
