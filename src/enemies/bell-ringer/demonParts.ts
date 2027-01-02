import { PixelCanvas } from '../../art/PixelCanvas';
import { bodyPart, type BodyPart } from '../../effects/bodyPart';
import { demonIdle, demonPixels } from './demonArt';

export const DEMON_PARTS = ['legBack', 'legFront', 'belly', 'chest', 'armBack', 'armFront', 'headB', 'headA'] as const;
export type DemonPart = (typeof DEMON_PARTS)[number];

/** Borda rasgada: os cortes nunca são retos. */
const jag = (at: number): number => [0, 1, 3, 1, 2, 0][at % 6]!;

/** A que pedaço do demônio pertence cada pixel do quadro parado. */
function partAt(x: number, y: number): DemonPart {
  const shoulder = y >= 31 && y <= 41;
  if (shoulder ? x <= 17 : y > 41 && y <= 55 && x <= 12) return 'armBack';
  if (x >= 28 && y >= 33 && y <= 48) return 'armFront';
  if (x <= 17 && y >= 51) return 'legBack';
  if (x >= 27 && y >= 54) return 'legFront';
  if (x < 25 && y < 28 + jag(x)) return 'headA';
  if (x >= 25 && y < 32 + jag(x)) return 'headB';
  return y < 42 + jag(x) * 2 ? 'chest' : 'belly';
}

/** Corta o desenho em pedaços. Nenhum pixel muda, some ou se repete. */
export function cutDemon(source: PixelCanvas): { name: DemonPart; canvas: PixelCanvas }[] {
  const pieces = DEMON_PARTS.map((name) => ({ name, canvas: new PixelCanvas(source.width, source.height) }));
  source.data.forEach((value, i) => {
    const part = partAt(i % source.width, Math.floor(i / source.width));
    pieces.find(({ name }) => name === part)!.canvas.data[i] = value;
  });
  return pieces;
}

let parts: BodyPart[] | null = null;
export function demonParts(): BodyPart[] {
  if (!parts) {
    const { x, y, width, height } = demonIdle();
    const sheet = demonPixels();
    const idle = new PixelCanvas(width, height);
    for (let row = 0; row < height; row++) {
      const from = (y + row) * sheet.width + x;
      idle.data.set(sheet.data.subarray(from, from + width), row * width);
    }
    parts = cutDemon(idle).map(({ name, canvas }) => bodyPart(name, canvas));
  }
  return parts;
}
