import { PixelCanvas } from '../art/PixelCanvas';
import { grain, patches, random } from '../art/noise';

const T = 16;
/** Lados abertos de um tile, somados: é por eles que a luz entra. */
export const OPEN = { up: 1, right: 2, down: 4, left: 8 } as const;
const EDGES = 16;
const VARIANTS = 3;
/** Quadros: todas as bordas em três versões, depois a pedra funda e o breu. */
export const TILE_FRAMES = {
  shade: EDGES * VARIANTS,
  deep: EDGES * VARIANTS + 1,
  count: EDGES * VARIANTS + 2,
} as const;
export const edgeFrame = (open: number, variant: number): number => open + (variant % VARIANTS) * EDGES;

export interface StonePalette {
  deep: string;
  shade: string;
  wall: string;
  mark: string;
  light: string;
  slab: string;
  slabShade: string;
  edge: string;
  rim: string;
}

export const GRAVEYARD_STONE: StonePalette = {
  deep: '#040607',
  shade: '#090d10',
  wall: '#131b20',
  mark: '#070a0c',
  light: '#27373f',
  slab: '#3d565a',
  slabShade: '#1d2a2e',
  edge: '#9dbfa8',
  rim: '#4b6468',
};

/** Cripta: a mesma pedra, sem musgo e sem sol. */
export const CRYPT_STONE: StonePalette = {
  deep: '#040607',
  shade: '#0a0f11',
  wall: '#172220',
  mark: '#080d0e',
  light: '#2c3d38',
  slab: '#647b70',
  slabShade: '#2c3d37',
  edge: '#cfdcc6',
  rim: '#8aa093',
};
/** Perto do chefe a pedra congela. */
export const FROST_STONE: StonePalette = {
  deep: '#04070c',
  shade: '#0b131e',
  wall: '#17273a',
  mark: '#08101a',
  light: '#2f4d68',
  slab: '#5b8aa6',
  slabShade: '#25405a',
  edge: '#e2f4fb',
  rim: '#8fc2da',
};

function bricks(canvas: PixelCanvas, x: number, base: string, mark: string, light: string, seed: number): void {
  const next = random(seed * 131 + 7);
  canvas.rect(x, 0, T, T, base);
  for (const y of [7, 15]) canvas.rect(x, y, T, 1, mark);
  canvas.rect(x + 5, 0, 1, 7, mark);
  canvas.rect(x + 12, 8, 1, 7, mark);
  for (let i = 0; i < 4; i++)
    canvas.rect(x + Math.floor(next() * 12), i % 2 ? 1 : 8, 1 + Math.floor(next() * 4), 1, light);
  // Rachaduras e lascas, para a parede não parecer repetida.
  for (let i = 0; i < 3; i++) {
    const [cx, cy] = [x + 1 + Math.floor(next() * 13), 1 + Math.floor(next() * 12)];
    canvas.rect(cx, cy, 1, 2, mark);
    canvas.set(cx + 1, cy + 2, mark);
  }
}

/** Faixa com todos os tiles. A luz vem do alto à esquerda; embaixo e à direita fica a sombra. */
export function paintTiles(stone: StonePalette): PixelCanvas {
  const canvas = new PixelCanvas(T * TILE_FRAMES.count, T);
  for (let variant = 0; variant < VARIANTS; variant++) {
    for (let open = 0; open < EDGES; open++) {
      const x = edgeFrame(open, variant) * T;
      const next = random(variant * 53 + open * 7 + 3);
      bricks(canvas, x, stone.wall, stone.mark, stone.light, variant + 1);
      if (open & OPEN.down) {
        canvas.rect(x, T - 4, T, 4, stone.shade);
        for (let i = 0; i < 5; i++) canvas.rect(x + Math.floor(next() * T), T - 6, 1, 2, stone.shade);
        canvas.rect(x, T - 1, T, 1, stone.deep);
      }
      if (open & OPEN.right) {
        canvas.rect(x + T - 3, 0, 3, T, stone.shade);
        canvas.rect(x + T - 1, 0, 1, T, stone.deep);
      }
      if (open & OPEN.left) {
        canvas.rect(x, 0, 1, T, stone.rim);
        canvas.rect(x + 1, 0, 1, T, stone.light);
      }
      if (open & OPEN.up) {
        // Lascas de pedra e terra deitadas, como o caminho da referência.
        for (let py = 0; py < 8; py++) {
          for (let px = 0; px < T; px++) {
            const n =
              patches(px / 5 + variant * 7, py / 1.7, 33, 0) +
              (grain(px + variant * 31, py, 4) - 0.5) * 0.2 -
              py * 0.05;
            canvas.set(
              x + px,
              py,
              n > 0.66 ? stone.rim : n > 0.42 ? stone.slab : n > 0.2 ? stone.slabShade : stone.shade,
            );
          }
        }
        for (let px = 0; px < T; px++) canvas.set(x + px, 0, grain(px, variant, 9) > 0.3 ? stone.edge : stone.rim);
        canvas.rect(x, 8, T, 1, stone.mark);
      }
    }
  }
  bricks(canvas, TILE_FRAMES.shade * T, stone.shade, stone.deep, stone.wall, 5);
  canvas.rect(TILE_FRAMES.deep * T, 0, T, T, stone.deep);
  return canvas;
}
