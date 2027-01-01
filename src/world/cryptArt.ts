import { PixelCanvas } from '../art/PixelCanvas';
import { grain, patches, random } from '../art/noise';

/** As duas imagens se repetem nos dois sentidos, para salas altas: cada repetição é um andar. */
export const CRYPT_SIZE = { width: 512, height: 320 } as const;

export interface CryptPalette {
  void: string;
  dark: string;
  brick: string;
  lit: string;
  mark: string;
  /** Luz da névoa vista pelas janelas, da mais clara para a mais escura. */
  mist: readonly [string, string, string];
  column: readonly [light: string, middle: string, shade: string];
}

/** Por baixo do cemitério: a mesma pedra esverdeada e a mesma névoa, vista por arcos quebrados. */
export const CRYPT: CryptPalette = {
  void: '#06090b',
  dark: '#0b1114',
  brick: '#121b1a',
  lit: '#1d2a27',
  mark: '#0a1012',
  mist: ['#8fae9e', '#64857a', '#3c5751'],
  column: ['#5d7268', '#34453f', '#18221f'],
};
export const FROST: CryptPalette = {
  void: '#070c14',
  dark: '#0e1826',
  brick: '#16263a',
  lit: '#284560',
  mark: '#0a1220',
  mist: ['#a9d3e6', '#6a9bb8', '#3a6285'],
  column: ['#86aec4', '#40617c', '#1b2c40'],
};

const { width: W, height: H } = CRYPT_SIZE;

/** Dentro de um arco apontado de gótico? */
function inArch(x: number, y: number, cx: number, top: number, bottom: number, half: number): boolean {
  const dx = Math.abs(x - cx);
  if (dx > half || y > bottom || y < top) return false;
  const rise = half * 1.5;
  const t = Math.min(1, (y - top) / rise);
  return dx <= half * Math.sin((t * Math.PI) / 2) ** 0.8;
}

/** Parede de tijolos com janelas em arco, por onde se vê a névoa e as árvores lá fora. */
export function paintCryptWall(palette: CryptPalette): PixelCanvas {
  const canvas = new PixelCanvas(W, H);
  const windows = [
    { cx: 92, top: 92, bottom: 226, half: 34 },
    { cx: 348, top: 78, bottom: 226, half: 44 },
  ];
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / 10);
    for (let x = 0; x < W; x++) {
      const shift = (row % 2) * 12;
      const seam = y % 10 === 9 || (x + shift) % 24 === 0;
      const n = patches(x / 64, y / 40, 11, 8);
      const brick = grain(Math.floor((x + shift) / 24) % 22, row, 5);
      let color = n + brick * 0.35 > 0.82 ? palette.lit : n + brick * 0.3 > 0.45 ? palette.brick : palette.dark;
      if (seam) color = palette.mark;
      else if (y % 10 === 0 && color === palette.lit && brick > 0.4) color = palette.column[1];
      canvas.set(x, y, color);
    }
  }
  for (const { cx, top, bottom, half } of windows) {
    for (let y = top - 12; y <= bottom + 6; y++) {
      for (let x = cx - half - 10; x <= cx + half + 10; x++) {
        if (inArch(x, y, cx, top, bottom, half)) {
          const n = patches(x / 34, y / 26, 23, 0) + (bottom - y) / 300;
          canvas.set(x, y, n > 0.72 ? palette.mist[0] : n > 0.48 ? palette.mist[1] : palette.mist[2]);
        } else if (inArch(x, y, cx, top - 9, bottom + 6, half + 8)) {
          const stone = (Math.floor(Math.atan2(y - bottom + half, x - cx) * 9) + 40) % 2;
          canvas.set(x, y, x < cx ? palette.column[stone ? 1 : 2] : palette.column[stone ? 2 : 2]);
        }
      }
    }
    // Galhos secos do lado de fora e as grades da janela.
    const next = random(cx);
    const tree = (x: number, y: number, angle: number, length: number, thick: number): void => {
      if (length < 7) return;
      const end = [x + Math.cos(angle) * length, y + Math.sin(angle) * length] as const;
      canvas.stroke([x, y], end, thick, thick * 0.65, palette.mist[2]);
      for (const turn of [-0.5 - next() * 0.3, 0.45 + next() * 0.3])
        tree(end[0], end[1], angle + turn, length * 0.68, thick * 0.6);
    };
    tree(cx + half * 0.25, bottom, -1.65, half * 0.9, 5);
    for (let y = top; y <= bottom; y++) {
      canvas.set(cx, y, palette.void);
      if (inArch(cx + half - 3, y, cx, top, bottom, half) && y % 30 === 0)
        for (let x = cx - half; x <= cx + half; x++) canvas.set(x, y, palette.void);
    }
    canvas.rect(cx - half - 10, bottom + 1, half * 2 + 20, 5, palette.column[1]);
    canvas.rect(cx - half - 10, bottom + 1, half * 2 + 20, 1, palette.column[0]);
  }
  // Nicho escuro com uma cruz entre as janelas.
  for (let y = 120; y <= 226; y++)
    for (let x = 190; x <= 250; x++) if (inArch(x, y, 220, 120, 226, 22)) canvas.set(x, y, palette.void);
  canvas.rect(218, 158, 4, 46, palette.column[1]);
  canvas.rect(208, 170, 24, 4, palette.column[1]);
  canvas.rect(218, 158, 1, 46, palette.column[0]);
  return canvas;
}

/** Colunas e arcos mais perto de quem joga, com correntes. O resto é transparente. */
export function paintCryptColumns(palette: CryptPalette): PixelCanvas {
  const canvas = new PixelCanvas(W, H);
  const [light, middle, shade] = palette.column;
  const stone = (x: number, y: number, t: number): string => {
    const crack = grain(x >> 1, y >> 2, 3) > 0.95 || (y % 46 === 0 && grain(x, y, 8) > 0.2);
    if (crack) return palette.void;
    const lit = t + (patches(x / 9, y / 13, 31, 0) - 0.5) * 0.35;
    return lit < 0.22 ? light : lit < 0.58 ? middle : lit < 0.86 ? shade : palette.void;
  };
  for (const cx of [20, 276]) {
    for (let y = 0; y < H; y++) for (let x = -13; x <= 13; x++) canvas.set(cx + x, y, stone(cx + x, y, (x + 13) / 26));
    for (const [y, half, tall] of [
      [60, 20, 7],
      [67, 16, 5],
      [252, 17, 6],
      [258, 21, 8],
    ] as const) {
      for (let dy = 0; dy < tall; dy++)
        for (let x = -half; x <= half; x++)
          canvas.set(
            cx + x,
            y + dy,
            dy === 0 ? light : dy === tall - 1 ? palette.void : stone(cx + x, y + dy, (x + half) / (half * 2)),
          );
    }
  }
  // Arco de pedra que liga uma coluna à outra, no alto.
  for (let x = 20; x <= 532; x++) {
    const t = ((x - 20) % 256) / 256;
    const rise = Math.sin(t * Math.PI) ** 0.7 * 46;
    for (let y = 0; y < 12; y++) {
      const wide = Math.floor(((x - 20) % 256) / 15);
      const edge = ((x - 20) % 256) % 15 === 0;
      canvas.set(x % W, 60 - rise + y, y === 0 ? light : y > 9 || edge ? palette.void : wide % 2 ? middle : shade);
    }
  }
  const next = random(77);
  for (const x of [88, 176, 356, 430]) {
    const length = 70 + Math.floor(next() * 70);
    for (let y = 20; y < 20 + length; y++) {
      if (y % 6 < 4) canvas.set(x + (y % 6 === 0 || y % 6 === 3 ? 0 : -1), y, palette.void);
      if (y % 6 === 1 || y % 6 === 2) canvas.set(x + 1, y, shade);
    }
  }
  return canvas;
}
