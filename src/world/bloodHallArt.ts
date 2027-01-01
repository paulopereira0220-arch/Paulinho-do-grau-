import { PixelCanvas, type Point } from '../art/PixelCanvas';
import { grain, patches, random } from '../art/noise';
import type { StonePalette } from './tileArt';

// Salão do demônio, desenhado em cima da referência do dono (references/cenario-chefe.png).

/** Altura do salão: do teto ao chão. A linha do chão é a de baixo da imagem. */
export const HALL = { height: 272, wallWidth: 736, columnWidth: 368, floorHeight: 64 } as const;
/** Onde fica a porta na parede e a coluna na sua faixa. */
const DOOR_X = 318;
const COLUMN_X = 184;
const BEAM = 50;

const BLOOD = ['#270706', '#460706', '#700605', '#a3100c', '#e02a1c'] as const;
const TEAL = ['#1b211d', '#2c403c', '#45605a', '#6a8d85', '#a9c6bf'] as const;
const BONE = ['#4d4642', '#9a9182', '#ece4d2'] as const;
const BLACK = '#050202';

export const BLOOD_STONE: StonePalette = {
  deep: '#050202',
  shade: '#0d0505',
  wall: '#170a0a',
  mark: '#060202',
  light: '#232030',
  slab: '#35344a',
  slabShade: '#270b0b',
  edge: '#a72b27',
  rim: '#540e11',
};

/** Escolhe a cor mais clara ou mais escura da lista com um pouco de granulado. */
function shade(colors: readonly string[], level: number, x: number, y: number): string {
  const index = Math.floor(level * colors.length + (grain(x, y, 17) - 0.5) * 0.9);
  return colors[Math.max(0, Math.min(colors.length - 1, index))]!;
}

/** Fio de sangue que escorre: claro no meio, com uma gota na ponta. */
function drip(canvas: PixelCanvas, x: number, y: number, length: number, bright = 3): void {
  for (let i = 0; i < length; i++) canvas.set(x, y + i, BLOOD[grain(x, y + i, 6) > 0.35 ? bright - 1 : bright - 2]!);
  canvas.rect(x, y + length - 3, 1, 3, BLOOD[bright]!);
  if (length > 12) canvas.rect(x + 1, y, 1, Math.floor(length * 0.6), BLOOD[1]);
}

function skull(canvas: PixelCanvas, x: number, y: number): void {
  canvas.ellipse(x, y - 5, 4, 4, BONE[1]);
  canvas.ellipse(x - 1, y - 6, 2, 2, BONE[2]);
  canvas.rect(x - 2, y - 2, 4, 2, BONE[0]);
  canvas.rect(x - 2, y - 5, 2, 2, BLACK);
  canvas.rect(x + 1, y - 5, 2, 2, BLACK);
}

/** Costelas e ossos soltos no chão. */
function bones(canvas: PixelCanvas, x: number, y: number, seed: number): void {
  const next = random(seed);
  for (let i = 0; i < 4; i++) {
    const px = x + i * 4;
    canvas.stroke([px, y], [px + 1, y - 4 - next() * 3], 1, 1, BONE[1]);
    canvas.set(px + 1, y - 5, BONE[2]);
  }
  canvas.path(
    [
      [x + 18, y],
      [x + 25, y - 5],
      [x + 34, y - 2],
      [x + 40, y],
    ],
    2.2,
    1.6,
    BONE[1],
  );
  canvas.path(
    [
      [x + 19, y - 1],
      [x + 25, y - 6],
      [x + 33, y - 3],
    ],
    1,
    1,
    BONE[2],
  );
}

function wallStones(canvas: PixelCanvas): void {
  const [bw, bh] = [92, 44];
  const { wallWidth: W, height: H } = HALL;
  for (let y = 0; y < H; y++) {
    const row = Math.floor((H - y) / bh);
    const ty = (H - y) % bh;
    for (let x = 0; x < W; x++) {
      const tx = (x + (row % 2) * 46) % bw;
      const edge = Math.min(tx, bw - tx, ty, bh - ty);
      const rough = patches(x / 11.5, y / 7, 3, 64) * 9 + patches(x / 4, y / 3, 9, 184) * 4;
      const n = patches(x / 23, y / 9, 21, 32);
      if (edge < 0.9) canvas.set(x, y, BLACK);
      else if (edge < rough - 1) canvas.set(x, y, n > 0.6 ? '#1f0908' : '#150606');
      else if (n > 0.8 && grain(x >> 2, y, 5) > 0.45) canvas.set(x, y, '#190b0c');
      else canvas.set(x, y, n > 0.52 ? '#101b21' : n > 0.24 ? '#0c1418' : '#0a0f13');
    }
  }
  // Clarões vermelhos que sobem do chão, pontilhados como na referência.
  for (const [cx, cy, rx, ry] of [
    [452, 196, 92, 110],
    [690, 210, 70, 90],
    [120, 214, 84, 96],
  ] as const) {
    for (let y = Math.max(0, cy - ry); y < H; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const power = 1 - Math.hypot((x - cx) / rx, (y - cy) / ry) + (grain(x, y, 2) - 0.5) * 0.16;
        const px = ((x % W) + W) % W;
        if (power > 0.72) canvas.set(px, y, '#4a0c0c');
        else if (power > 0.5) canvas.set(px, y, '#3a0809');
        else if (power > 0.3) canvas.set(px, y, '#290707');
        else if (power > 0.12 && (x + y) % 2) canvas.set(px, y, '#1e0607');
      }
    }
  }
}

/** Porta de madeira em arco, com a caveira no alto e o sangue escorrendo pelas tábuas. */
function door(canvas: PixelCanvas): void {
  const floor = HALL.height;
  const inside = (x: number, y: number, half: number, top: number): boolean => {
    if (y < top) return false;
    const rise = half * 1.25;
    const t = Math.min(1, (y - top) / rise);
    return Math.abs(x) <= half * Math.sin((t * Math.PI) / 2) ** 0.75;
  };
  for (let y = floor - 142; y < floor; y++) {
    for (let x = -62; x <= 62; x++) {
      const wide = y > floor - 42 ? 5 : 0;
      if (inside(x, y, 38, floor - 116)) {
        const plank = Math.floor((x + 60) / 7);
        const gap = (x + 60) % 7 === 0;
        const wet = patches(x / 5, y / 24, 7) + (y - floor + 60) / 260;
        const wood = grain(x, y >> 3, 12);
        if (gap || x === 0) canvas.set(DOOR_X + x, y, BLACK);
        else if (wet > 0.72) canvas.set(DOOR_X + x, y, BLOOD[wood > 0.55 ? 1 : 0]);
        else canvas.set(DOOR_X + x, y, wood > 0.72 ? '#372726' : plank % 2 ? '#1d1413' : '#150d0d');
      } else if (inside(x, y, 53 + wide, floor - 134)) {
        // Pedras do batente, separadas por sangue seco.
        const angle = y > floor - 74 ? y / 18 : Math.atan2(y - floor + 74, x) * 3.6;
        const part = Math.abs(angle - Math.round(angle));
        const rim = Math.abs(x) - 38 < 3 && y > floor - 80;
        const n = patches((x + 70) / 5, y / 5, 41);
        if (part < 0.1 || rim) canvas.set(DOOR_X + x, y, BLOOD[0]);
        else canvas.set(DOOR_X + x, y, n > 0.66 ? '#3b403b' : n > 0.4 ? '#232826' : n > 0.22 ? '#171315' : BLOOD[1]);
      }
    }
  }
  // Linha de sangue vivo por dentro do arco.
  for (let y = floor - 116; y < floor - 8; y++) {
    for (let x = -38; x <= 38; x++) {
      const border = inside(x, y, 38, floor - 116) && !inside(x + Math.sign(x), y, 38, floor - 116);
      if (border && patches(y / 9, x > 0 ? 3 : 8, 5) > 0.35) canvas.rect(DOOR_X + x, y, 1, 2, BLOOD[y % 5 ? 3 : 4]);
    }
  }
  for (const [x, length] of [
    [-22, 34],
    [-12, 52],
    [-2, 40],
    [8, 64],
    [17, 38],
    [26, 70],
  ] as const)
    drip(canvas, DOOR_X + x, floor - 112 + Math.abs(x) * 0.7, length);
  // Dobradiças de ferro.
  for (const y of [-72, -36]) {
    canvas.rect(DOOR_X - 36, floor + y, 26, 3, '#4b4547');
    canvas.rect(DOOR_X - 36, floor + y, 24, 1, '#9b9294');
    canvas.rect(DOOR_X - 36, floor + y - 4, 3, 11, '#4b4547');
    canvas.rect(DOOR_X - 20, floor + y - 3, 3, 9, '#3a2c2d');
    canvas.rect(DOOR_X - 34, floor + y + 3, 20, 3, BLOOD[2]);
  }
  canvas.ellipse(DOOR_X + 25, floor - 44, 3, 3, '#4b4547');
  canvas.set(DOOR_X + 24, floor - 45, '#9b9294');
  // Caveira da pedra do alto.
  const [sx, sy] = [DOOR_X, floor - 128];
  canvas.ellipse(sx, sy, 11, 9, '#4d3a2c');
  canvas.ellipse(sx, sy - 3, 8, 5, '#a98a63');
  canvas.ellipse(sx - 2, sy - 5, 4, 2, '#f0cf9c');
  for (const side of [-1, 1]) canvas.rect(sx + side * 5 - 2, sy - 1, 4, 4, BLACK);
  canvas.rect(sx - 1, sy + 2, 2, 2, BLACK);
  for (let i = -3; i <= 3; i++) canvas.rect(sx + i * 2, sy + 5, 1, 3, '#e3c08e');
  canvas.rect(sx - 7, sy + 9, 15, 2, BLOOD[3]);
  // Ossos no pé da porta.
  skull(canvas, DOOR_X - 30, floor);
  bones(canvas, DOOR_X - 20, floor - 1, 5);
}

/** Parede de blocos enormes com a porta. Fica no fundo. */
export function paintHallWall(): PixelCanvas {
  const canvas = new PixelCanvas(HALL.wallWidth, HALL.height);
  wallStones(canvas);
  door(canvas);
  return canvas;
}

/** Fuste e pé de uma coluna: pedra esverdeada coberta de sangue. */
function shaft(canvas: PixelCanvas, cx: number, top: number, bottom: number): void {
  const halfAt = (y: number) => 19 + Math.max(0, 1 - (bottom - y) / 42) ** 1.8 * 15;
  for (let y = top; y < bottom; y++) {
    const half = halfAt(y);
    const low = Math.max(0, 1 - (bottom - y) / 70);
    const high = Math.max(0, 1 - (y - top) / 60);
    for (let x = Math.round(-half); x <= half; x++) {
      const t = (x + half) / (half * 2);
      const light = Math.max(0, 1 - Math.abs(t - 0.52) * 2.1);
      // O sangue cobre as bordas, o alto e o pé; no meio a pedra aparece.
      const cover =
        patches((x + 40) / 4, y / 15, 13) * 0.75 + grain(x, y >> 1, 4) * 0.25 + low * 0.5 + high * 0.4 - light * 0.42;
      const wet = patches((x + 40) / 3, y / 20, 29);
      if (Math.abs(x) > half - 2) canvas.set(cx + x, y, BLOOD[0]);
      else if (cover > 0.34) canvas.set(cx + x, y, BLOOD[wet > 0.74 ? 3 : wet > 0.45 ? 2 : 1]);
      else canvas.set(cx + x, y, shade(TEAL, light * 0.9, x, y));
    }
  }
  // Veia que sobe enrolada na pedra.
  for (let y = top + 50; y < bottom - 46; y++) {
    const x = Math.round(cx - 2 + Math.sin(y / 15) * 7);
    canvas.rect(x, y, 2, 1, TEAL[0]);
    canvas.set(x + 2, y, grain(x, y, 3) > 0.3 ? TEAL[4] : TEAL[3]);
  }
  // Anel e almofada de sangue no pé.
  canvas.ellipse(cx, bottom - 7, 37, 7, BLOOD[1]);
  canvas.ellipse(cx, bottom - 6, 32, 5, BLOOD[2]);
  for (let x = -26; x <= 26; x++) if (grain(x, 3, 8) > 0.45) canvas.set(cx + x, bottom - 8 + (x & 3), BLOOD[3]);
  for (let x = -33; x <= 33; x++)
    if (grain(x, 1, 8) > 0.3) canvas.set(cx + x, bottom - 15 + (x & 1), TEAL[x & 1 ? 3 : 2]);
}

/** Capitel: galhos de carne que seguram a viga, garras de osso e um crânio comprido. */
function capital(canvas: PixelCanvas, cx: number, y: number): void {
  for (let row = 0; row < 26; row++) {
    const half = 19 + (1 - row / 26) ** 1.5 * 34;
    for (let x = Math.round(-half); x <= half; x++) {
      const n = patches((x + 70) / 4, (y + row) / 5 + Math.abs(x) / 9, 51);
      const color = n > 0.74 ? TEAL[2] : n > 0.58 ? BONE[0] : n > 0.36 ? '#1d0d0c' : n > 0.18 ? BLOOD[1] : BLACK;
      if (row < 20 || Math.abs(x) < 22) canvas.set(cx + x, y + row, color);
    }
  }
  for (const side of [-1, 1] as const) {
    const claw: Point[] = [
      [cx + side * 50, y + 8],
      [cx + side * 34, y + 21],
      [cx + side * 46, y + 34],
      [cx + side * 25, y + 56],
    ];
    canvas.path(claw.slice(0, 3), 5, 3, '#3b1f19');
    canvas.path(claw.slice(0, 3), 2, 1.5, '#8a6a52');
    canvas.path(claw.slice(2), 3, 1, BLOOD[3]);
    canvas.ellipse(cx + side * 46, y + 34, 1.5, 1.5, '#f4c38f');
  }
  canvas.polygon(
    [
      [cx - 11, y + 18],
      [cx + 11, y + 18],
      [cx + 9, y + 42],
      [cx + 5, y + 62],
      [cx - 5, y + 62],
      [cx - 9, y + 42],
    ],
    (x, py) => (grain(x, py >> 2, 6) > 0.7 ? BLOOD[1] : '#170707'),
  );
  canvas.ellipse(cx, y + 21, 7, 4, '#382f2f');
  for (const side of [-6, 5]) {
    canvas.rect(cx + side - 1, y + 30, 3, 9, '#8a5a34');
    canvas.rect(cx + side, y + 32, 2, 6, '#ffd79c');
  }
  for (let x = -5; x <= 5; x += 2) canvas.rect(cx + x, y + 60, 1, 4, BLOOD[x % 4 ? 3 : 4]);
  drip(canvas, cx - 8, y + 62, 30);
  drip(canvas, cx + 2, y + 64, 22);
  drip(canvas, cx + 15, y + 24, 44);
}

/** Pilha de vértebras encostada na coluna. */
function spine(canvas: PixelCanvas, [x1, y1]: Point, [x2, y2]: Point): void {
  const steps = Math.round(Math.abs(y2 - y1) / 4);
  for (let i = 0; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps + Math.sin(i * 1.3) * 2;
    const y = y1 + ((y2 - y1) * i) / steps;
    canvas.rect(x - 1, y, 3, 2, BONE[1]);
    canvas.set(x - 1, y, BONE[2]);
    if (i % 2) canvas.rect(x - 4, y + 1, 3, 1, BONE[0]);
    else canvas.rect(x + 2, y + 1, 3, 1, BONE[0]);
  }
}

/** Coluna, viga e tudo o que escorre delas. O resto é transparente e se repete a cada coluna. */
export function paintHallColumns(): PixelCanvas {
  const { columnWidth: W, height: floor } = HALL;
  const canvas = new PixelCanvas(W, floor);
  // O pé da coluna do andar de cima.
  shaft(canvas, 64, 0, BEAM - 1);
  shaft(canvas, COLUMN_X, BEAM + 18, floor);
  capital(canvas, COLUMN_X, BEAM + 13);
  for (let x = 0; x < W; x++) {
    const wet = patches(x / 23, 1, 61, 16);
    for (let y = 0; y < 14; y++) {
      const n = patches(x / 11.5, (y + 20) / 3, 71, 32);
      const stone = y === 0 ? TEAL[2] : y > 11 ? BLACK : n > 0.66 ? TEAL[2] : n > 0.44 ? '#271515' : '#170707';
      canvas.set(x, BEAM + y, wet > 0.5 && y > 0 && n < 0.72 ? BLOOD[n > 0.45 ? 1 : 0] : stone);
    }
    // Monte de sangue coagulado em cima da viga.
    const pile = Math.max(0, wet - 0.42) * 15;
    for (let i = 1; i <= pile; i++) canvas.set(x, BEAM - i, BLOOD[i > pile - 1.5 ? 2 : 1]);
    if (wet > 0.5 && grain(x, 2, 3) > 0.6) canvas.set(x, BEAM + 1, '#d0605c');
    if (wet > 0.46 && grain(x, 5, 3) > 0.72) drip(canvas, x, BEAM + 12, 5 + Math.floor(grain(x, 6, 3) ** 2 * 44));
  }
  skull(canvas, 118, BEAM);
  skull(canvas, 226, BEAM);
  bones(canvas, 84, BEAM - 1, 3);
  bones(canvas, 306, BEAM - 1, 8);
  canvas.path(
    [
      [90, BEAM - 2],
      [99, BEAM - 16],
      [95, BEAM - 27],
      [84, BEAM - 32],
    ],
    2,
    1,
    BONE[1],
  );
  spine(canvas, [COLUMN_X - 30, floor - 66], [COLUMN_X - 42, floor - 4]);
  spine(canvas, [COLUMN_X + 29, floor - 58], [COLUMN_X + 44, floor - 8]);
  skull(canvas, COLUMN_X - 54, floor);
  bones(canvas, COLUMN_X + 48, floor - 1, 12);
  bones(canvas, 20, floor - 1, 15);
  return canvas;
}

/** Piso de lajes azuladas encharcadas; embaixo, um emaranhado de ossos no escuro. */
export function paintHallFloor(): PixelCanvas {
  const { columnWidth: W, floorHeight: H } = HALL;
  const canvas = new PixelCanvas(W, H);
  const slabs = [0, 62, 128, 190, 244, 312];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const wet = patches(x / 23, 4, 81, 16);
      const n = patches(x / 11.5, y / 4, 91, 32);
      const gap = Math.min(...slabs.map((s) => Math.abs(x - s - Math.sin(y / 5) * 2)), W - x);
      let color: string;
      if (y < 3) color = wet > 0.36 ? BLOOD[y === 0 ? 2 : 1] : y === 0 ? '#4d4a63' : '#1f1a26';
      else if (y < 26) {
        const edge = Math.min(gap / 2, y - 2, 27 - y);
        const red = wet * 11 - y * 0.24 + (n - 0.5) * 7;
        if (gap < 1.5) color = BLACK;
        else if (red > 4.2) color = BLOOD[n > 0.6 ? 1 : 0];
        else if (edge < 3 + n * 4) color = '#271515';
        else color = n > 0.62 ? '#3b3a55' : n > 0.34 ? '#2c2a3c' : '#232026';
      } else if (y < 33) color = y > 30 ? BLACK : '#150707';
      else color = BLACK;
      canvas.set(x, y, color);
    }
  }
  for (let x = 0; x < W; x++) {
    const wet = patches(x / 23, 4, 81, 16);
    if (wet > 0.36 && grain(x, 1, 5) > 0.68) canvas.set(x, 1, '#c9595a');
    if (wet > 0.44 && grain(x, 2, 5) > 0.78) drip(canvas, x, 3, 6 + Math.floor(grain(x, 3, 5) * 30), 2);
  }
  const next = random(33);
  const wrap = (points: readonly Point[], width: number, color: string) => {
    for (const shift of [-W, 0, W])
      canvas.path(
        points.map(([x, y]): Point => [x + shift, y]),
        width,
        1,
        color,
      );
  };
  for (let i = 0; i < 46; i++) {
    const [x, y] = [next() * W, 37 + next() * 22];
    const [dx, dy] = [(next() - 0.5) * 34, (next() - 0.5) * 16];
    const color = ['#3a3852', '#56547a', '#360e13', '#4b2024', '#8584a6'][i % 5]!;
    wrap(
      [
        [x, y],
        [x + dx * 0.5, y + dy - 4],
        [x + dx, Math.max(35, y + dy)],
      ],
      i % 5 === 4 ? 1 : 2,
      color,
    );
  }
  return canvas;
}
