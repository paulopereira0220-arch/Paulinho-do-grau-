import { PixelCanvas } from '../../art/PixelCanvas';
import { bodyPart, type BodyPart } from '../../effects/bodyPart';
import { enemySource } from './enemyArt';

export const DEMON_PARTS = ['legBack', 'legFront', 'belly', 'chest', 'armBack', 'armFront', 'headB', 'headA'] as const;
export type DemonPart = (typeof DEMON_PARTS)[number];

/** Borda rasgada: os cortes nunca são retos. */
const jag = (at: number): number => [0, 1, 3, 1, 2, 0][at % 6]!;

/** A que pedaço do demônio pertence cada pixel do desenho do dono. */
function partAt(x: number, y: number): DemonPart {
  if (x <= 15 && y >= 52) return 'legBack';
  if (x >= 27 && y >= 54) return 'legFront';
  if (x <= 8 + jag(y) && y >= 16) return 'armBack';
  if (x >= 34 - jag(y) && y >= 29) return 'armFront';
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
export const demonParts = (): BodyPart[] =>
  (parts ??= cutDemon(enemySource('hornedDemon')).map(({ name, canvas }) => bodyPart(name, canvas)));
