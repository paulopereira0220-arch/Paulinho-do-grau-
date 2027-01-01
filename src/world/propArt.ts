import { PixelCanvas } from '../art/PixelCanvas';
import { grain, random } from '../art/noise';

/** Chão na linha 84, centro na coluna 40. */
export const PROP_FRAME = { width: 80, height: 88, originX: 40, originY: 84 } as const;
export const FLAME_FRAMES = 4;
export const PROP_FRAMES = [
  'altar',
  'lever-off',
  'lever-on',
  'statue',
  'candles',
  'skulls',
  'gate-closed',
  'gate-open',
  'seal',
] as const;
export type PropFrame = (typeof PROP_FRAMES)[number];

const LIT = '#9db3a6';
const STONE = '#566a62';
const SHADE = '#2b3834';
const DARK = '#11181a';
const IRON = '#3a444b';
const WAX = '#d9cfae';
const BONE = '#c9c4ad';
const BONE_SHADE = '#7d7a68';

const canvasFor = () => new PixelCanvas(PROP_FRAME.width, PROP_FRAME.height, PROP_FRAME.originX, PROP_FRAME.originY);

/** Bloco de pedra com luz em cima e à esquerda. */
function block(canvas: PixelCanvas, x: number, y: number, width: number, height: number, seed: number): void {
  canvas.rect(x, y, width, height, STONE);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const n = grain((x + px) >> 1, (y + py) >> 1, seed) + px / width - 0.35;
      if (n > 0.85) canvas.set(x + px, y + py, SHADE);
    }
  }
  canvas.rect(x, y, width, 1, LIT);
  canvas.rect(x, y, 1, height, LIT);
  canvas.rect(x + width - 2, y + 1, 2, height - 1, SHADE);
  canvas.rect(x, y + height - 1, width, 1, DARK);
}

function candle(canvas: PixelCanvas, x: number, y: number, height: number): void {
  canvas.rect(x - 1, y - height, 3, height, WAX);
  canvas.rect(x + 1, y - height, 1, height, '#98865c');
  canvas.set(x, y - height - 1, DARK);
}

function skull(canvas: PixelCanvas, x: number, y: number): void {
  canvas.ellipse(x, y - 5, 4.5, 4, BONE);
  canvas.rect(x - 2, y - 2, 5, 2, BONE_SHADE);
  canvas.rect(x - 2, y - 5, 2, 2, DARK);
  canvas.rect(x + 2, y - 5, 2, 2, DARK);
  canvas.set(x + 1, y - 3, DARK);
}

/** Onde ficam as chamas de cada objeto, a partir do chão. */
export const FLAMES: Partial<Record<PropFrame, readonly (readonly [x: number, y: number])[]>> = {
  altar: [
    [-20, -41],
    [-14, -37],
    [20, -42],
  ],
  candles: [
    [-7, -12],
    [0, -19],
    [7, -9],
  ],
};

const PAINTERS: Record<PropFrame, (canvas: PixelCanvas) => void> = {
  altar(canvas) {
    block(canvas, -30, -5, 60, 5, 1);
    block(canvas, -25, -24, 50, 19, 2);
    block(canvas, -29, -30, 58, 6, 3);
    // Pano escuro com a barra rasgada e o símbolo dos chifres.
    for (let x = -11; x <= 11; x++)
      canvas.rect(x, -30, 1, 17 + Math.floor(grain(x + 20, 1, 4) * 5), x < -8 ? '#4a4360' : '#2c2840');
    canvas.path(
      [
        [-5, -25],
        [-4, -20],
        [0, -18],
        [4, -20],
        [5, -25],
      ],
      1.4,
      1.4,
      '#b5a9cf',
    );
    canvas.rect(0, -21, 1, 6, '#b5a9cf');
    candle(canvas, -20, -30, 9);
    candle(canvas, -14, -30, 5);
    candle(canvas, 20, -30, 10);
    skull(canvas, 13, -30);
  },
  'lever-off': (canvas) => lever(canvas, -13),
  'lever-on': (canvas) => lever(canvas, 13),
  statue(canvas) {
    block(canvas, -15, -16, 30, 16, 6);
    block(canvas, -18, -20, 36, 4, 7);
    const robe = (x: number, y: number) =>
      x + (y % 9) / 4 < -5 ? LIT : grain(x, y >> 2, 5) > 0.62 || x > 5 ? SHADE : STONE;
    canvas.polygon(
      [
        [-12, -20],
        [-9, -44],
        [-6, -56],
        [6, -56],
        [9, -44],
        [12, -20],
      ],
      robe,
    );
    canvas.ellipse(0, -60, 7, 8, STONE);
    canvas.ellipse(-2, -61, 5, 7, LIT);
    canvas.ellipse(1, -58, 4, 5, DARK);
    canvas.polygon(
      [
        [-8, -48],
        [3, -40],
        [8, -46],
        [4, -36],
        [-7, -40],
      ],
      STONE,
    );
    canvas.rect(1, -52, 2, 15, LIT);
    canvas.rect(-2, -48, 8, 2, LIT);
  },
  candles(canvas) {
    canvas.ellipse(0, -1, 12, 2, '#8d7f5c');
    candle(canvas, -7, 0, 9);
    candle(canvas, 0, 0, 16);
    candle(canvas, 7, 0, 6);
  },
  skulls(canvas) {
    const next = random(9);
    for (const [x, y] of [
      [-16, 0],
      [-7, 0],
      [3, 0],
      [13, 0],
      [-11, -7],
      [-1, -7],
      [8, -6],
      [-4, -13],
    ] as const)
      skull(canvas, x + Math.round(next() * 2), y);
    canvas.stroke([-22, -2], [-12, -4], 2, 1.5, BONE);
    canvas.stroke([14, -2], [25, -1], 2, 1.5, BONE_SHADE);
  },
  'gate-closed': (canvas) => gate(canvas, true),
  'gate-open': (canvas) => gate(canvas, false),
  seal,
};

function lever(canvas: PixelCanvas, lean: number): void {
  block(canvas, -11, -10, 22, 10, 8);
  canvas.stroke([0, -9], [lean, -34], 3, 3, IRON);
  canvas.stroke([-1, -9], [lean - 1, -34], 1, 1, '#76858e');
  canvas.ellipse(lean, -36, 4, 4, '#b08a3e');
  canvas.ellipse(lean - 1, -37, 2, 2, '#ffd88a');
}

/** Estacas de osso presas com sangue: fecham uma saída da borda até o demônio cair. */
function seal(canvas: PixelCanvas): void {
  for (const x of [-7, -1, 5]) {
    canvas.path(
      [
        [x, 0],
        [x + 1, -24],
        [x - 1, -46],
        [x + 1, -64],
      ],
      4,
      3,
      BONE_SHADE,
    );
    canvas.stroke([x - 1, -2], [x - 1, -62], 1, 1, BONE);
  }
  for (const y of [-50, -18]) {
    canvas.stroke([-9, y], [8, y - 4], 4, 4, '#460706');
    canvas.stroke([-9, y - 1], [8, y - 5], 1, 1, '#a3100c');
    for (let x = -8; x < 8; x += 3) canvas.rect(x, y, 1, 4 + Math.floor(grain(x, y, 2) * 12), '#a3100c');
  }
  skull(canvas, -1, -30);
  canvas.rect(-3, -35, 2, 2, '#ff3a24');
  canvas.rect(1, -35, 2, 2, '#ff3a24');
}

/** Passagem em arco no fundo da sala. */
function gate(canvas: PixelCanvas, closed: boolean): void {
  const inside = (x: number, y: number, half: number, top: number) =>
    Math.abs(x) <= half && y > top && (y > top + half || Math.hypot(x, y - top - half) <= half);
  for (let y = -72; y < 0; y++) {
    for (let x = -32; x <= 32; x++) {
      if (inside(x, y, 21, -60)) canvas.set(x, y, y > -14 - Math.abs(x) / 3 ? '#0d1416' : '#04070a');
      else if (inside(x, y, 30, -70)) {
        const seam =
          y > -40 ? y % 10 === 0 : Math.floor(Math.atan2(y + 40, x) * 7) !== Math.floor(Math.atan2(y + 40, x + 1) * 7);
        canvas.set(x, y, seam ? DARK : x < -25 ? LIT : grain(x >> 1, y >> 1, 12) > 0.6 || x > 24 ? SHADE : STONE);
      }
    }
  }
  if (!closed) return;
  for (let x = -18; x <= 18; x += 9) {
    for (let y = -60; y < 0; y++) {
      if (!inside(x, y, 21, -60)) continue;
      canvas.rect(x - 1, y, 3, 1, IRON);
      canvas.set(x - 1, y, '#76858e');
    }
  }
  for (const y of [-42, -16]) {
    canvas.rect(-21, y, 43, 3, IRON);
    canvas.rect(-21, y, 43, 1, '#76858e');
  }
  canvas.rect(-5, -33, 11, 10, '#8a6b2e');
  canvas.rect(-5, -33, 11, 1, '#ffd88a');
  canvas.rect(0, -30, 2, 4, DARK);
}

export function drawProp(frame: PropFrame): PixelCanvas {
  const canvas = canvasFor();
  PAINTERS[frame](canvas);
  return canvas;
}

export const FLAME_FRAME = { width: 9, height: 13 } as const;
/** Chama de vela dourada e apagada: laranja vivo é só para perigo. */
export function drawFlame(step: number): PixelCanvas {
  const canvas = new PixelCanvas(FLAME_FRAME.width, FLAME_FRAME.height, 4, 12);
  const sway = [0, 1, 0, -1][step]!;
  const tall = [9, 8, 10, 8][step]!;
  canvas.path(
    [
      [0, -1],
      [sway * 0.5, -tall * 0.6],
      [sway, -tall],
    ],
    4,
    1,
    '#c98f3a',
  );
  canvas.path(
    [
      [0, -1],
      [sway * 0.5, -tall * 0.6],
    ],
    2.4,
    1,
    '#ffe3a0',
  );
  return canvas;
}

/** Espinhos de ferro, um tile. */
export function drawSpikes(): PixelCanvas {
  const canvas = new PixelCanvas(16, 16);
  canvas.rect(0, 13, 16, 3, DARK);
  for (const [x, top] of [
    [3, 2],
    [8, 0],
    [13, 3],
  ] as const) {
    canvas.polygon(
      [
        [x - 3, 14],
        [x, top],
        [x + 2, 14],
      ],
      (px) => (px < x ? '#aebcc2' : '#5b6a72'),
    );
    canvas.set(x, top, '#f2f7f8');
  }
  return canvas;
}

/** Água rasa que se repete para o lado. */
export function drawWater(): PixelCanvas {
  const canvas = new PixelCanvas(64, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 64; x++) {
      const wave = Math.round(Math.sin((x / 64) * Math.PI * 4) * 0.8 + 1);
      if (y < wave) continue;
      const shine = Math.sin((x / 64) * Math.PI * 6 + y * 1.3) > 0.82 && y > 3;
      canvas.set(x, y, y === wave ? '#a9cbbd' : shine ? '#4d756c' : y < 6 ? '#274a46' : '#16302f');
    }
  }
  return canvas;
}
