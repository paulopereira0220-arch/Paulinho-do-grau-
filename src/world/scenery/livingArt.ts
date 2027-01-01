import { PixelCanvas, type Point } from '../../art/PixelCanvas';
import { random, tree, COLORS } from '../graveyardArt';

// Partes do cemitério que se mexem. Cada desenho tem vários quadros prontos; em jogo só se troca o quadro.

/** Converte um balanço de -1 a 1 no número do quadro. */
export const swayFrame = (sway: number, frames: number): number =>
  Math.round(((Math.max(-1, Math.min(1, sway)) + 1) / 2) * (frames - 1));

export const TREE_FRAME = { width: 410, height: 270, originX: 205, originY: 264 } as const;
export const TREE_SWAYS = 9;
const TREES = [
  { seed: 41, size: 72 },
  { seed: 77, size: 80 },
] as const;
export const TREE_KINDS = TREES.length;

export function drawTree(kind: number, frame: number): PixelCanvas {
  const { seed, size } = TREES[kind]!;
  const canvas = new PixelCanvas(TREE_FRAME.width, TREE_FRAME.height, TREE_FRAME.originX, TREE_FRAME.originY);
  const sway = (frame / (TREE_SWAYS - 1)) * 2 - 1;
  tree(canvas, seed, 0, 0, size, COLORS.nearTree, sway);
  canvas.stroke([-5, -4], [-3, -size * 0.7], 2, 1, COLORS.nearTreeLight);
  return canvas;
}

export const GRASS_FRAME = { width: 24, height: 18, originX: 12, originY: 17 } as const;
export const GRASS_KINDS = 6;
export const GRASS_SWAYS = 7;

/** Tufo de capim. As pontas andam mais que a raiz. */
export function drawGrass(kind: number, frame: number): PixelCanvas {
  const canvas = new PixelCanvas(GRASS_FRAME.width, GRASS_FRAME.height, GRASS_FRAME.originX, GRASS_FRAME.originY);
  const sway = (frame / (GRASS_SWAYS - 1)) * 2 - 1;
  const next = random(kind * 97 + 13);
  for (let i = 0; i < 6 + kind * 2; i++) {
    const x = -7 + next() * 14;
    const height = 3 + next() * (kind > 3 ? 12 : 7);
    const lean = (next() - 0.5) * 4 + sway * height * 0.62;
    const middle: Point = [x + lean * 0.3, -height * 0.55];
    const color = next() > 0.55 ? '#b3954f' : next() > 0.4 ? '#7c6638' : '#5d5433';
    canvas.stroke([x, 0], middle, 1, 1, color);
    canvas.stroke(middle, [x + lean, -height + Math.abs(lean) * 0.25], 1, 1, color);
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
  const dark = '#0a1519';
  const edge = '#1b3137';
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

/** Nuvens baixas em camada própria, para poderem andar. */
export function paintClouds(): PixelCanvas {
  const width = 1024;
  const canvas = new PixelCanvas(width, 256);
  const next = random(83);
  for (let i = 0; i < 15; i++) {
    const x = next() * width;
    const y = 40 + next() * 150;
    const size = 0.6 + next() * 0.9;
    for (const [dy, color] of [
      [4, '#5f938f'],
      [0, '#8ab5ac'],
      [-3, '#a9cabc'],
    ] as const) {
      for (let puff = 0; puff < 7; puff++) {
        const px = x + (puff - 3) * 24 * size + next() * 12;
        const rx = (30 - Math.abs(puff - 3) * 5) * size * (dy < 0 ? 0.6 : 1);
        const ry = (8 - Math.abs(puff - 3) * 1.4) * size * (dy < 0 ? 0.5 : 1);
        for (const offset of [-width, 0, width]) canvas.ellipse(px + offset, y + dy, rx, Math.max(1, ry), color);
      }
    }
  }
  return canvas;
}

export function drawBell(): PixelCanvas {
  const canvas = new PixelCanvas(11, 13, 5, 0);
  canvas.rect(-1, 0, 2, 3, '#3f6462');
  canvas.polygon(
    [
      [-2, 2],
      [2, 2],
      [4, 10],
      [-4, 10],
    ],
    '#3f6462',
  );
  canvas.rect(0, 11, 1, 1, '#2c4b4b');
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
