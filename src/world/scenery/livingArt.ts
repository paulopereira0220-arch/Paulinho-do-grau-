import { PixelCanvas, type Point } from '../../art/PixelCanvas';
import { grain, patches, random } from '../../art/noise';
import { COLORS, mistTree } from '../graveyardArt';
import type { RoomTheme } from '../roomData';

// Partes do cemitério que se mexem. Cada desenho tem vários quadros prontos; em jogo só se troca o quadro.

/** Converte um balanço de -1 a 1 no número do quadro. */
export const swayFrame = (sway: number, frames: number): number =>
  Math.round(((Math.max(-1, Math.min(1, sway)) + 1) / 2) * (frames - 1));

export const TREE_FRAME = { width: 340, height: 270, originX: 170, originY: 262 } as const;
export const TREE_SWAYS = 7;
const TREES = [
  { seed: 41, thick: true },
  { seed: 86, thick: false },
  { seed: 12, thick: false },
] as const;
export const TREE_KINDS = TREES.length;

export function drawTree(kind: number, frame: number): PixelCanvas {
  const { seed, thick } = TREES[kind]!;
  const canvas = new PixelCanvas(TREE_FRAME.width, TREE_FRAME.height, TREE_FRAME.originX, TREE_FRAME.originY);
  mistTree(canvas, seed, thick, (frame / (TREE_SWAYS - 1)) * 2 - 1);
  return canvas;
}

export const GRASS_FRAME = { width: 34, height: 26, originX: 17, originY: 24 } as const;
export const GRASS_KINDS = 8;
export const GRASS_SWAYS = 7;
interface GrassLook {
  bright: readonly string[];
  dark: readonly string[];
  /** Cores das florezinhas na ponta. Vazio = sem flores. */
  flowers: readonly string[];
}
export const GRASS_LOOKS = {
  graveyard: {
    bright: ['#8a4c22', '#b76a2f', '#dd8d3d', '#f2b45c', '#ffdb8a'],
    dark: ['#1c1516', '#352624', '#543327', '#7a4526', '#a8622e'],
    flowers: [],
  },
  /** Verde com pontinhos laranja e sangue respingado. */
  swamp: {
    bright: ['#163a1e', '#24602c', '#3a8a3c', '#6cb44c', '#b8dc6a'],
    dark: ['#08140c', '#10281a', '#1c4426', '#7a1210', '#3a7a3a'],
    flowers: ['#ff9a3c', '#ffd070', '#d8281c'],
  },
  titans: {
    bright: ['#26480c', '#427416', '#6a9e24', '#a4cc44', '#e4f48c'],
    dark: ['#0c1808', '#1a3410', '#305a18', '#8a1612', '#5c8c28'],
    flowers: ['#f4ffb0', '#d8281c'],
  },
} as const satisfies Partial<Record<RoomTheme, GrassLook>>;
export type GrassTheme = keyof typeof GRASS_LOOKS;

/** Moita de capim queimado. Os quatro primeiros tipos pegam luz; os outros ficam na sombra. */
export function drawGrass(theme: GrassTheme, kind: number, frame: number): PixelCanvas {
  const look: GrassLook = GRASS_LOOKS[theme];
  const canvas = new PixelCanvas(GRASS_FRAME.width, GRASS_FRAME.height, GRASS_FRAME.originX, GRASS_FRAME.originY);
  const sway = (frame / (GRASS_SWAYS - 1)) * 2 - 1;
  const next = random(kind * 97 + 13);
  const colors = kind < 4 ? look.bright : look.dark;
  const blades = 20 + (kind % 4) * 5;
  for (let i = 0; i < blades; i++) {
    const t = i / blades;
    const x = -11 + next() * 22;
    // Atrás as folhas são altas e escuras; na frente, baixas e acesas.
    const height = (5 + (kind % 4) * 2) * (1.25 - t * 0.75) * (1 - Math.abs(x) / 24) * (0.6 + next() * 0.7);
    const lean = (next() - 0.5) * 5 + sway * height * 0.6;
    const color = colors[Math.min(4, Math.floor(t * 3 + next() * 2.2))]!;
    const middle: Point = [x + lean * 0.3, -height * 0.55];
    canvas.stroke([x, 1], middle, 1, 1, color);
    const tip: Point = [x + lean, -height + Math.abs(lean) * 0.25];
    canvas.stroke(middle, tip, 1, 1, color);
    if (next() > 0.7) canvas.rect(tip[0] - 1, tip[1], 2, 1, colors[Math.min(4, Math.floor(t * 3) + 2)]!);
    if (look.flowers.length > 0 && i % 6 === 2)
      canvas.rect(tip[0] - 1, tip[1] - 1, 2, 2, look.flowers[(i + kind) % look.flowers.length]!);
  }
  return canvas;
}

export const CROW_FRAME = { width: 20, height: 16, originX: 10, originY: 15 } as const;
export const CROW_POSES = ['rest', 'look', 'peck', 'up', 'middle', 'down'] as const;
export type CrowPose = (typeof CROW_POSES)[number];

/** Corvo olhando para a direita. */
export function drawCrow(pose: CrowPose): PixelCanvas {
  const canvas = new PixelCanvas(CROW_FRAME.width, CROW_FRAME.height, CROW_FRAME.originX, CROW_FRAME.originY);
  const body = '#101820';
  const shine = '#2e4250';
  const flying = pose === 'up' || pose === 'middle' || pose === 'down';
  if (flying) {
    canvas.ellipse(0, -6, 5, 2, body);
    canvas.ellipse(5, -7, 2, 2, body);
    canvas.stroke([7, -7], [9, -6], 1, 1, '#4b4a44');
    canvas.polygon(
      [
        [-4, -7],
        [-9, -8],
        [-9, -5],
      ],
      body,
    );
    const tip = { up: -14, middle: -8, down: -1 }[pose];
    canvas.polygon(
      [
        [-3, -7],
        [3, -7],
        [-2, tip],
        [-5, tip + 1],
      ],
      body,
    );
    canvas.stroke([-1, -7], [-3, tip + 2], 1, 1, shine);
    return canvas;
  }
  const head: Point = pose === 'peck' ? [6, -3] : pose === 'look' ? [3, -10] : [4, -9];
  canvas.ellipse(0, -5, 5, 3, body);
  canvas.polygon(
    [
      [-3, -6],
      [-9, -2],
      [-4, -3],
    ],
    body,
  );
  canvas.stroke([3, -6], head, 4, 3, body);
  canvas.ellipse(head[0], head[1], 2, 2, body);
  if (pose === 'look') canvas.stroke([1, -10], [-1, -9], 1, 1, '#4b4a44');
  else canvas.stroke([head[0] + 2, head[1]], [head[0] + 4, head[1] + 1], 1, 1, '#4b4a44');
  canvas.set(head[0] + (pose === 'look' ? -1 : 1), head[1] - 1, '#dfe9e2');
  canvas.stroke([-3, -6], [1, -5], 1, 1, shine);
  for (const x of [-1, 1]) canvas.stroke([x, -2], [x, 0], 1, 1, '#4b4a44');
  return canvas;
}

export const WISP_FRAME = { width: 26, height: 32, originX: 13, originY: 22 } as const;
export const WISP_FRAMES = 6;

/** Fogo-fátuo: chama pálida que flutua sobre os túmulos. */
export function drawWisp(frame: number): PixelCanvas {
  const canvas = new PixelCanvas(WISP_FRAME.width, WISP_FRAME.height, WISP_FRAME.originX, WISP_FRAME.originY);
  const a = (frame / WISP_FRAMES) * Math.PI * 2;
  for (const [size, color] of [
    [6, '#8fc4a8'],
    [4, '#c4ecc9'],
    [2, '#f6fff0'],
  ] as const) {
    canvas.ellipse(0, 0, size, size, color);
    for (let y = 0; y < size * 2.4; y++) {
      const width = size * (1 - y / (size * 2.4)) ** 1.3;
      canvas.rect(Math.sin(a - y * 0.45) * y * 0.16 - width, -y, width * 2, 1, color);
    }
  }
  return canvas;
}

export const FRONT_FRAME = { width: 120, height: 84, originX: 60, originY: 83 } as const;
export const FRONT_SWAYS = 7;
export const FRONT_KINDS = ['weeds', 'cross', 'fence', 'stone'] as const;
export type FrontKind = (typeof FRONT_KINDS)[number];

/** Silhuetas escuras bem perto da câmera, na frente de tudo. */
export function drawFront(kind: FrontKind, frame: number): PixelCanvas {
  const canvas = new PixelCanvas(FRONT_FRAME.width, FRONT_FRAME.height, FRONT_FRAME.originX, FRONT_FRAME.originY);
  const sway = (frame / (FRONT_SWAYS - 1)) * 2 - 1;
  const dark = '#050809';
  const edge = '#2a1b17';
  if (kind === 'cross') {
    canvas.stroke([-6, 0], [2, -58], 9, 8, dark);
    canvas.stroke([-15, -40], [19, -44], 8, 7, dark);
    canvas.stroke([-9, -4], [-2, -58], 1, 1, edge);
  } else if (kind === 'fence') {
    for (let x = -50; x <= 50; x += 14) {
      const tilt = x === -8 ? 7 : 0;
      const height = x === 20 ? 24 : 46;
      canvas.stroke([x, 0], [x + tilt, -height], 4, 3, dark);
      canvas.polygon(
        [
          [x + tilt - 4, -height],
          [x + tilt, -height - 9],
          [x + tilt + 4, -height],
        ],
        dark,
      );
    }
    canvas.stroke([-54, -32], [54, -30], 3, 3, dark);
    canvas.stroke([-54, -12], [54, -12], 3, 3, dark);
  } else if (kind === 'stone') {
    canvas.ellipse(-4, -30, 20, 20, dark);
    canvas.rect(-24, -30, 41, 31, dark);
    canvas.stroke([-22, -34], [-16, -45], 1, 1, edge);
  }
  const next = random(FRONT_KINDS.indexOf(kind) * 31 + 7);
  const blades = kind === 'weeds' ? 46 : 22;
  for (let i = 0; i < blades; i++) {
    const x = (next() - 0.5) * 104;
    const height = (kind === 'weeds' ? 18 : 9) + next() * (kind === 'weeds' ? 42 : 20) * (1 - Math.abs(x) / 64);
    const lean = (next() - 0.5) * 12 + sway * height * 0.3;
    const middle: Point = [x + lean * 0.3, -height * 0.55];
    canvas.stroke([x, 0], middle, 3, 2, i % 5 ? dark : edge);
    canvas.stroke(middle, [x + lean, -height], 2, 1, i % 5 ? dark : edge);
  }
  return canvas;
}

/** Nuvens baixas em camada própria, com o mesmo serrilhado do céu, para poderem andar. */
export function paintClouds(): PixelCanvas {
  const width = 1024;
  const canvas = new PixelCanvas(width, 256);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < 256; y++) {
      const slip = y + grain(x, 0, 15) * 8 + grain(Math.floor(x / 3), 1, 16) * 7;
      const n = patches((x / width) * 7, slip / 40, 61, 7) * 0.65 + patches((x / width) * 24, slip / 17, 62, 24) * 0.35;
      const edge = n - Math.abs(slip - 110) / 300;
      if (edge > 0.47) canvas.set(x, y, COLORS.sky[edge > 0.58 ? 6 : edge > 0.52 ? 5 : 4]!);
    }
  }
  return canvas;
}

export function drawBell(): PixelCanvas {
  const canvas = new PixelCanvas(11, 13, 5, 0);
  canvas.rect(-1, 0, 2, 3, '#56705f');
  canvas.polygon(
    [
      [-2, 2],
      [2, 2],
      [4, 10],
      [-4, 10],
    ],
    '#56705f',
  );
  canvas.rect(0, 11, 1, 1, '#3b4b47');
  return canvas;
}

export function drawLeaf(): PixelCanvas {
  const canvas = new PixelCanvas(5, 3);
  canvas.rect(1, 0, 3, 2, '#ffffff');
  canvas.rect(0, 1, 4, 1, '#ffffff');
  return canvas;
}

export function drawPuff(): PixelCanvas {
  const canvas = new PixelCanvas(9, 7, 4, 3);
  canvas.ellipse(0, 0, 4, 3, '#ffffff');
  return canvas;
}
