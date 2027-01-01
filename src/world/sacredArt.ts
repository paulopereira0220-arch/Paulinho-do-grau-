import { PixelCanvas, type Point } from '../art/PixelCanvas';
import { grain } from '../art/noise';

/** Sineira, sino rachado e relíquia. Chão na linha 92, centro na coluna 40. */
export const SACRED_FRAME = { width: 80, height: 96, originX: 40, originY: 92 } as const;
/** Quadros da sineira: ela respira e o sino de mão balança. */
export const RINGER_FRAMES = 8;
export const SACRED_FRAMES = [
  ...Array.from({ length: RINGER_FRAMES }, (_, i) => `ringer-${i}`),
  'arch',
  'pedestal',
  'heart',
  'soul',
] as const;

const DARK = '#0b0f12';
const STONE = ['#1b2526', '#2b3835', '#43544e', '#61756c', '#8fa69a'] as const;
const CLOTH = ['#0e0c14', '#191622', '#262233', '#383248', '#544b68'] as const;
const BRONZE = ['#1f1710', '#45301b', '#73512b', '#a67c41', '#dcb872'] as const;
const DEAD_BRONZE = ['#12171a', '#232c2e', '#35423f', '#4b5c55', '#6a7d73'] as const;
const GOLD = ['#3a2410', '#6e4a1c', '#a8772c', '#dcae50', '#ffe6a0'] as const;
const BONE = ['#4d4031', '#87745a', '#bba888', '#e2d5b6'] as const;
const FLESH = ['#35060a', '#6b0c12', '#a3151c', '#d33a36', '#ff9a86'] as const;
const JADE = ['#1f6b58', '#4fc79c', '#a8ffd8', '#effff8'] as const;
const BLOOD = '#8c0f12';

const canvasFor = () =>
  new PixelCanvas(SACRED_FRAME.width, SACRED_FRAME.height, SACRED_FRAME.originX, SACRED_FRAME.originY);

/** Escolhe o tom de 0 (escuro) a 1 (claro), com grão para não ficar liso. */
function tone<T extends readonly string[]>(ramp: T, light: number, x: number, y: number, seed: number): string {
  const value = light + (grain(x, y, seed) - 0.5) * 0.34;
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(value * ramp.length)))]!;
}

function ringer(canvas: PixelCanvas, step: number): void {
  const turn = (step / RINGER_FRAMES) * Math.PI * 2;
  const breath = Math.round(Math.sin(turn) * 0.9);
  const sway = Math.sin(turn + 1);
  // Manto: pregas que descem até a barra rasgada.
  for (let y = -46; y <= 0; y++) {
    const t = (y + 46) / 46;
    const left = -7 - t * 10 - Math.sin(t * 3) * 2;
    const right = 6 + t * 8;
    const shift = y < -14 ? breath * (1 - t) : 0;
    for (let x = Math.round(left); x <= right; x++) {
      if (y > -6 && grain(x >> 1, 3, 9) * 7 > -y + 1.5) continue;
      const fold = Math.sin(x * (0.9 - t * 0.32) + Math.sin(y * 0.09) * 2);
      const light = 0.62 - (x - left) / (right - left) / 1.7 + fold * 0.2 - t * 0.12;
      canvas.set(x, y + shift, tone(CLOTH, light, x, y >> 2, 21));
    }
  }
  const top = breath;
  // Costas curvadas e capuz caído para a frente.
  canvas.ellipse(-1, -44 + top, 10, 7, CLOTH[2]);
  for (let y = -66; y <= -42; y++) {
    const t = (y + 66) / 24;
    const half = Math.sqrt(Math.min(1, t * 2.4)) * 10.5;
    for (let x = Math.round(-half + 2 - t * 3); x <= half + 3; x++) {
      const light = 0.8 - (x + half) / (half * 2) / 1.4 + Math.sin(x * 0.8 + y * 0.35) * 0.14;
      canvas.set(x, y + top, tone(CLOTH, light, x, y, 22));
    }
  }
  canvas.stroke([-5, -65 + top], [-10, -61 + top], 3, 1, CLOTH[2]);
  // Rosto: sombra, osso, venda e sangue.
  canvas.ellipse(6, -53 + top, 7, 9, DARK);
  canvas.ellipse(7, -52 + top, 5, 7, BONE[1]);
  canvas.ellipse(8, -53 + top, 4, 6, BONE[2]);
  canvas.rect(6, -47 + top, 5, 2, BONE[1]);
  canvas.rect(11, -51 + top, 2, 2, BONE[3]);
  for (let x = 1; x <= 13; x++) {
    canvas.rect(x, -57 + top, 1, 4, x % 4 === 0 ? BONE[1] : BONE[3]);
    canvas.set(x, -55 + top, BONE[1]);
  }
  canvas.rect(7, -56 + top, 4, 3, BLOOD);
  canvas.rect(8, -53 + top, 1, 6, BLOOD);
  canvas.set(10, -52 + top, BLOOD);
  canvas.rect(7, -46 + top, 5, 1, DARK);
  for (const x of [7, 9, 11]) canvas.set(x, -47 + top, BONE[3]);
  for (const [x, drop] of [
    [2, 12],
    [3, 9],
    [4, 14],
    [13, 7],
  ] as const)
    canvas.stroke([x, -52 + top], [x + sway * 0.8, -52 + drop + top], 1, 1, '#c9c6bf');
  // Cajado de corda com o sino de mão.
  const hand: Point = [18, -36 + top];
  canvas.stroke([19, 0], [18, -58 + top], 2, 2, BONE[0]);
  canvas.stroke([18, 0], [17, -58 + top], 1, 1, BONE[1]);
  canvas.path(
    [
      [17, -58 + top],
      [20, -65 + top],
      [26, -65 + top],
      [28, -60 + top],
    ],
    2.4,
    1.5,
    BONE[1],
  );
  const bellX = 28 + Math.round(sway * 1.6);
  canvas.stroke([28, -60 + top], [bellX, -55 + top], 1, 1, BONE[2]);
  bell(canvas, bellX, -55 + top, 9, 4, BRONZE, true);
  // Braço e mão de osso.
  canvas.path([[2, -41 + top], [9, -33 + top], hand], 7, 5, CLOTH[2]);
  canvas.path(
    [
      [1, -43 + top],
      [8, -36 + top],
      [15, -38 + top],
    ],
    2,
    2,
    CLOTH[4],
  );
  canvas.ellipse(hand[0], hand[1], 2.5, 2.5, BONE[2]);
  for (const y of [-38, -36, -34]) canvas.rect(17, y + top, 4, 1, BONE[3]);
  // Terço com caveirinha no peito.
  for (let i = 0; i < 7; i++) canvas.set(-3 + i * 1.5, -40 + Math.sin((i / 6) * Math.PI) * 6 + top, BONE[2]);
  canvas.rect(0, -33 + top, 3, 3, BONE[3]);
  canvas.set(0, -32 + top, DARK);
  canvas.set(2, -32 + top, DARK);
}

/** Sino visto de frente. `y` é onde ele fica preso. */
function bell(
  canvas: PixelCanvas,
  cx: number,
  y: number,
  height: number,
  half: number,
  ramp: typeof BRONZE | typeof DEAD_BRONZE,
  awake: boolean,
): void {
  for (let dy = 0; dy < height; dy++) {
    const t = dy / (height - 1);
    const wide = half * (0.5 + 0.22 * Math.min(1, t * 5) + 0.28 * Math.max(0, (t - 0.55) / 0.45) ** 1.5);
    for (let x = -Math.round(wide); x <= wide; x++) {
      const round = x / wide;
      const band = height > 12 && (dy === Math.round(height * 0.24) || dy === Math.round(height * 0.72)) ? 0.25 : 0;
      const light = 0.78 - Math.abs(round + 0.4) * 0.52 + band;
      canvas.set(cx + x, y + dy, tone(ramp, light, cx + x, y + dy, 31));
    }
  }
  canvas.rect(cx - 1, y + height, 3, 2, ramp[2]);
  if (height < 12) return;
  // A rachadura: viva brilha, calada é só um corte.
  const crack: Point[] = [
    [cx + 3, y + height - 1],
    [cx + 1, y + height - 8],
    [cx + 5, y + height - 13],
    [cx + 2, y + height - 19],
    [cx + 4, y + height - 23],
  ];
  canvas.path(crack, 4, 2, awake ? JADE[0] : DARK);
  canvas.path(crack, awake ? 2.4 : 1.5, 1, awake ? JADE[2] : DARK);
  canvas.stroke(crack[2]!, [cx + 10, y + height - 17], 1, 1, awake ? JADE[1] : DARK);
  canvas.stroke(crack[1]!, [cx - 5, y + height - 11], 1, 1, awake ? JADE[1] : DARK);
  if (awake) canvas.stroke(crack[0]!, crack[1]!, 1, 1, JADE[3]);
}

/** Arco de pedra com a viga e as correntes. O sino é outra imagem, que balança. */
function arch(canvas: PixelCanvas): void {
  for (let y = -84; y <= 0; y++) {
    for (let x = -36; x <= 36; x++) {
      const column = Math.abs(x) >= 25 && Math.abs(x) <= 34 && y > -62;
      const ring = Math.hypot(x, (y + 56) * 1.25);
      const curve = y <= -56 && ring >= 24.5 && ring <= 35;
      const foot = Math.abs(x) >= 22 && y > -7;
      const lintel = y > -60 && y < -54 && Math.abs(x) >= 23;
      if (!column && !curve && !foot && !lintel) continue;
      // Pedaços que já caíram.
      if (curve && x > 9 && x < 15 && grain(x, y >> 1, 5) > 0.42) continue;
      const solid = foot || lintel || column;
      const side = x < 0 ? (x + 36) / 12 : (x - 24) / 12;
      // Na curva, a luz bate no lado de fora, em cima e à esquerda.
      const light = solid
        ? 0.74 - side * 0.5 + (column ? 0 : 0.14)
        : 0.42 + (ring - 30) * 0.03 - (x * 0.35 + (y + 56) * 0.5) * 0.014;
      const turn = Math.atan2((y + 56) * 1.25, x) * 6;
      const seam = solid
        ? column && (y % 9 === 0 || (x + (Math.floor(y / 9) % 2) * 5) % 11 === 0)
        : Math.floor(turn) !== Math.floor(Math.atan2((y + 56) * 1.25, x + 1.2) * 6);
      canvas.set(x, y, seam ? DARK : tone(STONE, light, x >> 1, y >> 1, 41));
    }
  }
  // Viga de madeira que segura o sino.
  for (let x = -27; x <= 27; x++)
    for (let y = -60; y < -55; y++)
      canvas.set(x, y, y === -60 ? '#6a4a2c' : grain(x >> 2, y, 6) > 0.5 ? '#3a2717' : '#4d351f');
  for (const x of [-31, 30]) {
    canvas.rect(x - 2, -50, 5, 2, BONE[1]);
    canvas.ellipse(x, -44, 4, 4, BONE[2]);
    canvas.rect(x - 2, -41, 5, 3, BONE[1]);
    canvas.rect(x - 2, -45, 2, 2, DARK);
    canvas.rect(x + 1, -45, 2, 2, DARK);
  }
  // Musgo e cera derretida nas bases.
  for (let x = -35; x <= 35; x++) {
    if (Math.abs(x) < 22) continue;
    if (grain(x, 1, 8) > 0.45) canvas.rect(x, -7, 1, 1 + Math.floor(grain(x, 2, 8) * 4), '#3f5a3c');
  }
}

/** Coluna de ouro e osso onde a relíquia repousa, com a redoma quebrada. */
function pedestal(canvas: PixelCanvas): void {
  const slab = (half: number, top: number, height: number, ramp: readonly string[]) => {
    for (let y = 0; y < height; y++)
      for (let x = -half; x <= half; x++)
        canvas.set(
          x,
          top + y,
          y === height - 1 ? DARK : tone(ramp, (y === 0 ? 0.95 : 0.66) - ((x + half) / half) * 0.24, x, y, 51),
        );
  };
  slab(18, -6, 6, STONE);
  slab(14, -11, 5, STONE);
  for (let y = -34; y < -11; y++) {
    const half = 8 + Math.round(Math.abs(y + 23) / 5);
    for (let x = -half; x <= half; x++)
      canvas.set(x, y, tone(STONE, 0.72 - ((x + half) / half) * 0.3 + (x % 4 === 0 ? -0.2 : 0), x, y, 52));
  }
  slab(14, -38, 4, GOLD);
  // Aros de ouro e espinhos em volta do coração.
  for (const side of [-1, 1]) {
    canvas.path(
      [
        [side * 12, -38],
        [side * 15, -50],
        [side * 11, -63],
        [side * 2, -69],
      ],
      3,
      2,
      GOLD[2],
    );
    canvas.path(
      [
        [side * 12 - 1, -38],
        [side * 15 - 1, -50],
        [side * 11 - 1, -63],
      ],
      1,
      1,
      GOLD[4],
    );
    for (const [y, x] of [
      [-44, 14],
      [-52, 15],
      [-60, 12],
    ] as const)
      canvas.stroke([side * x, y], [side * (x + 5), y - 4], 2, 1, GOLD[3]);
  }
  canvas.stroke([0, -69], [0, -78], 2, 2, GOLD[3]);
  canvas.stroke([-4, -75], [4, -75], 2, 2, GOLD[3]);
  canvas.set(0, -79, GOLD[4]);
  for (const x of [-9, -4, 5, 9]) canvas.rect(x, -35, 1, 3 + Math.floor(grain(x, 1, 3) * 14), BLOOD);
}

/** Coração que ainda bate. Centro na altura -52. */
function heart(canvas: PixelCanvas): void {
  for (let y = -62; y <= -41; y++) {
    for (let x = -11; x <= 11; x++) {
      const px = x / 9.4;
      const py = -(y + 52) / 9.4;
      if ((px * px + py * py - 1) ** 3 - px * px * py ** 3 > 0) continue;
      canvas.set(x, y, tone(FLESH, 0.72 - (px + 0.5) * 0.3 + py * 0.14, x, y, 61));
    }
  }
  canvas.path(
    [
      [-3, -60],
      [-4, -65],
      [-8, -66],
    ],
    4,
    3,
    FLESH[2],
  );
  canvas.path(
    [
      [3, -60],
      [3, -67],
    ],
    4,
    3,
    FLESH[1],
  );
  canvas.path(
    [
      [6, -58],
      [9, -63],
    ],
    3,
    2,
    FLESH[3],
  );
  canvas.path(
    [
      [-5, -56],
      [-1, -51],
      [-3, -46],
    ],
    1,
    1,
    FLESH[0],
  );
  canvas.path(
    [
      [4, -56],
      [2, -50],
      [4, -46],
    ],
    1,
    1,
    FLESH[0],
  );
  canvas.rect(-6, -57, 2, 2, FLESH[4]);
}

/** Alma do rastro do dash: rosto gritando e cauda. Base em y = 0. */
function soul(canvas: PixelCanvas): void {
  for (let y = -34; y <= 0; y++) {
    const t = (y + 34) / 34;
    const half = t < 0.35 ? Math.sqrt(1 - ((t - 0.3) / 0.32) ** 2) * 8 : 8 * (1 - (t - 0.35) / 0.65) ** 0.8;
    const bend = Math.sin(t * 5) * 3 * t;
    for (let x = Math.round(-half + bend); x <= half + bend; x++) {
      const edge = Math.abs(x - bend) / Math.max(1, half);
      if (t > 0.5 && grain(x, y >> 1, 12) < (t - 0.5) * 1.1) continue;
      canvas.set(x, y, edge > 0.75 ? JADE[0] : edge > 0.4 ? JADE[1] : JADE[2]);
    }
  }
  canvas.rect(-4, -27, 3, 4, DARK);
  canvas.rect(2, -27, 3, 4, DARK);
  canvas.ellipse(0, -18, 2, 3.5, DARK);
}

/** O sino fica pendurado em (0, 0), para balançar por ali. */
export const BELL_FRAME = { width: 44, height: 48, originX: 22, originY: 4 } as const;
export function drawShrineBell(awake: boolean): PixelCanvas {
  const canvas = new PixelCanvas(BELL_FRAME.width, BELL_FRAME.height, BELL_FRAME.originX, BELL_FRAME.originY);
  canvas.rect(-3, -3, 7, 2, DEAD_BRONZE[3]);
  canvas.rect(-3, -1, 2, 5, DEAD_BRONZE[2]);
  canvas.rect(2, -1, 2, 5, DEAD_BRONZE[2]);
  bell(canvas, 0, 3, 32, 17, awake ? BRONZE : DEAD_BRONZE, awake);
  canvas.ellipse(0, 37, 3, 3, awake ? BRONZE[3] : DEAD_BRONZE[2]);
  return canvas;
}

export function drawSacred(frame: (typeof SACRED_FRAMES)[number]): PixelCanvas {
  const canvas = canvasFor();
  if (frame.startsWith('ringer-')) {
    ringer(canvas, Number(frame.slice(7)));
    // Luz na beirada, para ela não sumir no escuro do refúgio.
    canvas.outline('#7fa39a', '#0a0d10');
  } else if (frame === 'arch') arch(canvas);
  else if (frame === 'pedestal') pedestal(canvas);
  else if (frame === 'heart') heart(canvas);
  else soul(canvas);
  return canvas;
}
