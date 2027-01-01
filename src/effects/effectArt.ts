import { PixelCanvas, type Point } from '../art/PixelCanvas';

export const SLASH_FRAME = { width: 96, height: 80 } as const;
export const SLASH_STEPS = 4;
export type SlashKind = 'attack1' | 'attack2' | 'attack3' | 'airAttack' | 'execute';

type Curve = readonly [Point, Point, Point];

/** Curvas de cada golpe, olhando para a direita. (0, 0) é o meio da imagem. */
const CURVES: Record<SlashKind, readonly Curve[]> = {
  attack1: [
    [
      [-16, -24],
      [22, -16],
      [16, 22],
    ],
  ],
  attack2: [
    [
      [-16, 22],
      [24, 16],
      [14, -26],
    ],
  ],
  attack3: [
    [
      [-20, -26],
      [20, -12],
      [24, 24],
    ],
    [
      [-20, 24],
      [22, 14],
      [24, -26],
    ],
  ],
  airAttack: [
    [
      [-10, -32],
      [34, -20],
      [6, 32],
    ],
  ],
  execute: [
    [
      [-26, -28],
      [18, -14],
      [28, 28],
    ],
    [
      [-26, 28],
      [18, 16],
      [28, -28],
    ],
  ],
};

const C = { core: '#fff6ee', edge: '#d02a22', deep: '#7a0f12' };

function pointOn([a, b, c]: Curve, t: number): Point {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
}

/** Três riscos curvos de garra. O passo vai de "nascendo" a "sumindo". */
export function drawSlash(kind: SlashKind, step: number): PixelCanvas {
  const canvas = new PixelCanvas(SLASH_FRAME.width, SLASH_FRAME.height, SLASH_FRAME.width / 2, SLASH_FRAME.height / 2);
  const [from, to, thickness] = (
    [
      [0, 0.55, 1],
      [0, 1, 1.15],
      [0.25, 1, 0.8],
      [0.6, 1, 0.45],
    ] as const
  )[step]!;
  const pass = (curve: Curve, offset: number, color: string, extra: number) => {
    for (let t = from; t <= to; t += 0.012) {
      const [x, y] = pointOn(curve, t);
      const [nx, ny] = pointOn(curve, Math.min(1, t + 0.02));
      const length = Math.hypot(nx - x, ny - y) || 1;
      // Grosso no meio e fino nas pontas, como um arranhão.
      const position = (t - from) / (to - from);
      const radius = Math.sin(position * Math.PI) * 1.9 * thickness + extra;
      const px = x - ((ny - y) / length) * offset;
      const py = y + ((nx - x) / length) * offset;
      if (radius > 0.3) canvas.ellipse(px, py, Math.max(0.6, radius), Math.max(0.6, radius), color);
    }
  };
  for (const curve of CURVES[kind]) {
    for (const offset of [-8, 0, 8]) {
      pass(curve, offset, C.deep, 1.3);
      pass(curve, offset, C.edge, 0.5);
      pass(curve, offset, C.core, -0.5);
    }
  }
  return canvas;
}

const DIGITS = [
  ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  ['#..#.', '#..#.', '#..#.', '#####', '...#.', '...#.', '...#.'],
  ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  ['#####', '....#', '...#.', '..#..', '..#..', '.#...', '.#...'],
  ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
];
export const DIGIT_FRAME = { width: 7, height: 9 } as const;

/** Números de dano em branco; a cor é aplicada na hora. */
export function drawDigit(digit: number): PixelCanvas {
  const canvas = new PixelCanvas(DIGIT_FRAME.width, DIGIT_FRAME.height, 1, 1);
  const rows = DIGITS[digit]!;
  // Contorno escuro completo, para ler em qualquer fundo.
  for (const [color, spread] of [
    ['#0b0e16', 1],
    ['#ffffff', 0],
  ] as const) {
    rows.forEach((row, y) =>
      [...row].forEach((char, x) => {
        if (char === '#') canvas.rect(x - spread, y - spread, 1 + spread * 2, 1 + spread * 2, color);
      }),
    );
  }
  return canvas;
}

export function drawSpark(): PixelCanvas {
  const canvas = new PixelCanvas(3, 3);
  canvas.rect(0, 0, 3, 3, '#ffffff');
  return canvas;
}
