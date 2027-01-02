import type Phaser from 'phaser';
import { PixelCanvas } from '../../art/PixelCanvas';
import { grain } from '../../art/noise';
import { heroFrame } from '../../player/sprites/heroArt';
import atlas from './images/beelzebub.json';
import sheet from './images/beelzebub.webp';

// O Belzebu são os GIFs do dono (references/belzebu-*.gif), pixel por pixel: não repintar nem redesenhar.
// A folha tem os quadros recortados (`cells`: lugar na folha, tamanho e distância até os pés) e as animações de cada forma.
// As moscas, os tiros e os anéis que passavam da borda do GIF saíram do quadro e voam de verdade pela sala.

export const BEELZEBUB = {
  sheet: 'beelzebub',
  skeleton: 'beelzebub-skeleton',
  eaten: 'beelzebub-eaten',
} as const;

export type Form = 'man' | 'fly';
type Anims = Record<string, number[]>;
const ANIMS: Record<Form, Anims> = { man: atlas.man, fly: atlas.fly };

/** Quadro em que todos os recortes cabem, e onde ficam os pés. */
const FRAME = { width: 420, height: 244 } as const;
const FEET = { x: 180, y: 216 } as const;
export const BEELZEBUB_ORIGIN = { x: FEET.x / FRAME.width, y: FEET.y / FRAME.height } as const;
/** Quadros de cada bicho solto: a mosca bate as asas, a gota de sangue pulsa. */
export const LOOSE_FRAMES = { fly: 2, gore: 4 } as const;

let image: HTMLImageElement;

export async function loadBeelzebubArt(): Promise<void> {
  image = new Image();
  image.src = sheet;
  await image.decode();
}

export const frameCount = (form: Form, name: string): number => ANIMS[form][name]!.length;
export const frameKey = (form: Form, name: string, index: number): string => `${form}:${name}-${index}`;

export function createBeelzebubTexture(textures: Phaser.Textures.TextureManager): void {
  const texture = textures.addImage(BEELZEBUB.sheet, image)!;
  const { width, height } = FRAME;
  for (const form of ['man', 'fly'] as const)
    for (const [name, list] of Object.entries(ANIMS[form]))
      list.forEach((index, i) => {
        const [x, y, w, h, left, top] = atlas.cells[index] as [number, number, number, number, number, number];
        texture.add(frameKey(form, name, i), 0, x, y, w, h)!.setTrim(width, height, FEET.x + left, FEET.y + top, w, h);
      });
  for (const [name, [x, y, w, h]] of Object.entries(atlas.loose)) texture.add(name, 0, x!, y!, w!, h!);
}

/** Carne viva na borda das mordidas, no formato ABGR. */
const RAW = [0xff12107a, 0xff2422c0, 0xff4a5ad8] as const;
export const EATEN_FRAMES = 14;
/** Onde as moscas começam a comer, no quadro parado do Paulinho. */
const BITES = [
  [62, 30],
  [48, 48],
  [72, 52],
  [56, 66],
  [44, 82],
  [70, 84],
  [58, 42],
  [66, 74],
] as const;

/** O Paulinho sendo comido: as mordidas crescem até se encontrarem. O desenho original só é lido; isto é uma cópia que some. */
export function eatenHero(step: number): PixelCanvas {
  const source = heroFrame(0);
  const { width, height } = source;
  const canvas = new PixelCanvas(width, height);
  const reach = (step / (EATEN_FRAMES - 1)) * 1.25;
  source.data.forEach((value, i) => {
    if (!value) return;
    const [x, y] = [i % width, Math.floor(i / width)];
    // A espada cai antes; ela ninguém come.
    if (x >= 80 && y >= 56) return;
    const near = Math.min(...BITES.map(([bx, by], k) => Math.hypot(x - bx, y - by) / 34 + (k % 4) * 0.12));
    const bitten = reach - near - (grain(x >> 1, y >> 1, 5) - 0.5) * 0.24;
    if (bitten > 0.07) return;
    canvas.data[i] = bitten > 0 ? RAW[Math.floor(grain(x, y, step) * RAW.length)]! : value;
  });
  return canvas;
}
