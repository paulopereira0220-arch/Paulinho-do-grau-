import { grain, patches, random } from '../art/noise';
import { PixelCanvas, type Paint, type Point } from '../art/PixelCanvas';

// Cenário da fase 1, fiel ao primeiro quadro de references/cenarios-por-fase.jpg:
// névoa verde-clara ao fundo, pedra quase preta na frente e capim laranja onde a luz bate.
// As cores foram medidas na imagem.

export const COLORS = {
  sky: ['#4b6660', '#617e6f', '#749481', '#8bae99', '#a4c7b0', '#c2e3cd', '#def7df'],
  mist: '#d8f2db',
  /** Silhuetas do fundo, da mais distante para a mais próxima. */
  far: '#86a895',
  hill: '#789c88',
  near: '#62806f',
  treeDeep: '#3b4b47',
  tree: '#4b6059',
  treeLight: '#66826f',
};

type Shades = readonly [deep: string, dark: string, middle: string, light: string, shine: string];
const STONE: Shades = ['#0a1114', '#1a282d', '#2d474c', '#40605e', '#6d9284'];
const MOSS: Shades = ['#14181a', '#2b3a33', '#4a6150', '#6b7b57', '#a39a62'];
const INDIGO: Shades = ['#0b0e19', '#171c2e', '#252e48', '#374565', '#56688a'];
const SUNLIT: Shades = ['#2a1712', '#663d1b', '#a35c2a', '#d8853c', '#f4b968'];
const DRY_BRIGHT = ['#8a4c22', '#b76a2f', '#dd8d3d', '#f2b45c', '#ffdb8a'];
const DRY_DARK = ['#1c1516', '#352624', '#543327', '#7a4526', '#a8622e'];

const WIDTH = 2048;
const FAR_WIDTH = 1024;
const HEIGHT = 512;
export const MIDDLE_GROUND = 240;

/** Desenha três vezes lado a lado, para a imagem se repetir sem emenda. */
function seamless(width: number, draw: (offset: number) => void): void {
  for (const offset of [-width, 0, width]) draw(offset);
}

/** Pedra gasta: manchas, pontos soltos e o lado da sombra mais fechado. */
const stone =
  (shades: Shades, seed: number): Paint =>
  (x, y) => {
    const n =
      patches(x / 6, y / 8, seed) * 0.7 + patches(x / 2.5, y / 2, seed + 3) * 0.3 + (grain(x, y, seed) - 0.5) * 0.12;
    return shades[n > 0.66 ? 3 : n > 0.4 ? 2 : 1];
  };

/** Céu de nuvens em camadas com bordas serrilhadas, mais claro no meio. */
export function paintSky(): PixelCanvas {
  const canvas = new PixelCanvas(FAR_WIDTH, 360);
  const tones = COLORS.sky.length - 1;
  for (let x = 0; x < FAR_WIDTH; x++) {
    for (let y = 0; y < 360; y++) {
      // Cada coluna escorrega um pouco: é o serrilhado vertical da referência.
      const slip = y + grain(x, 0, 5) * 9 + grain(Math.floor(x / 3), 1, 6) * 8;
      const band = 1 - Math.min(1, Math.abs(slip - 150) / 165);
      const noise =
        patches((x / FAR_WIDTH) * 9, slip / 52, 21, 9) * 0.62 + patches((x / FAR_WIDTH) * 26, slip / 21, 22, 26) * 0.38;
      const tone = Math.round((band * 0.68 + (noise - 0.5) * 0.95 + 0.1) * tones);
      canvas.set(x, y, COLORS.sky[Math.max(0, Math.min(tones, tone))]!);
    }
  }
  return canvas;
}

/** Galho torto que se divide. O vento dobra pouco o tronco e muito as pontas. */
function limb(
  canvas: PixelCanvas,
  next: () => number,
  from: Point,
  angle: number,
  length: number,
  width: number,
  sway: number,
  depth = 0,
): void {
  let [x, y] = from;
  let turn = angle;
  const parts = depth < 2 ? 5 : 3;
  for (let i = 1; i <= parts; i++) {
    turn += (next() - 0.5) * 0.75 + sway * 0.012 * (depth + 1);
    // As pontas procuram a luz e voltam a subir.
    turn += (-Math.PI / 2 - turn) * (depth > 0 ? 0.16 : 0.05);
    const to: Point = [x + (Math.cos(turn) * length) / parts, y + (Math.sin(turn) * length) / parts];
    const thick = width * (1 - (i - 1) / (parts * 1.7));
    const color = depth > 2 ? COLORS.treeDeep : COLORS.tree;
    canvas.stroke([x, y], to, thick, width * (1 - i / (parts * 1.7)), color);
    [x, y] = to;
    if (depth < 4 && i > 1 && length > 12) {
      const side = (i + depth) % 2 ? 1 : -1;
      const spread = 0.55 + next() * 0.6;
      limb(canvas, next, to, turn + side * spread, length * (0.48 + next() * 0.2), width * 0.45, sway, depth + 1);
    }
  }
}

/** Casca: riscos verticais que só pintam por cima do tronco. */
function bark(
  canvas: PixelCanvas,
  seed: number,
  x: number,
  ground: number,
  width: number,
  height: number,
  colors: readonly string[],
): void {
  const next = random(seed);
  for (let i = 0; i < (width * height) / 26; i++) {
    const bx = x + (next() - 0.5) * width;
    const by = ground - next() * height;
    canvas.stain(bx, by, 0.5 + next() * 0.8, 3 + next() * 9, colors[Math.floor(next() * colors.length)]!);
  }
}

/** Árvore seca na névoa. `thick` faz o troncão que se abre em dois, da esquerda da referência. */
export function mistTree(canvas: PixelCanvas, seed: number, thick: boolean, sway: number): void {
  const next = random(seed);
  const width = thick ? 42 : 20;
  const height = thick ? 92 : 66;
  const wander = patches(seed, 0, 3) * 10 - 5;
  const crown: Point = [wander, -height];
  const edge = (side: number): Point[] => [
    [side * width * 0.95, 0],
    [side * width * 0.55, -height * 0.16],
    [wander * 0.5 + side * width * 0.42, -height * 0.6],
    [wander + side * width * (thick ? 0.7 : 0.45), -height - 4],
  ];
  canvas.polygon([...edge(-1), ...edge(1).reverse()], COLORS.tree);
  const boughs = thick ? [-1.25, -0.45, 0.2, 0.75] : [-1.1, -0.35, 0.3, 0.95];
  boughs.forEach((lean, i) => {
    const base: Point = [crown[0] + lean * width * 0.4, crown[1] + (i % 2) * 6];
    limb(canvas, next, base, -Math.PI / 2 + lean * 0.75, thick ? 92 : 84, width * (thick ? 0.46 : 0.5), sway);
  });
  bark(canvas, seed + 9, wander * 0.5, 0, width * 1.3, height * 1.25, [
    COLORS.treeDeep,
    COLORS.treeDeep,
    COLORS.treeLight,
  ]);
}

/** Luz quente só na beirada do desenho: `reach` pixels para dentro, do lado indicado. */
function rimLight(
  canvas: PixelCanvas,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  [dx, dy]: Point,
  reach: number,
  colors: readonly string[],
): void {
  const lit: [number, number, string][] = [];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!canvas.has(x, y)) continue;
      const wide = reach * (0.35 + patches(x / 11, y / 13, 41) * 1.1);
      for (let step = 1; step <= wide; step++) {
        if (canvas.has(x + dx * step, y + dy * step)) continue;
        const shade = (step / wide) * 0.8 + grain(x, Math.floor(y / 3), 8) * 0.45;
        lit.push([x, y, colors[Math.min(colors.length - 1, Math.floor(shade * colors.length))]!]);
        break;
      }
    }
  }
  for (const [x, y, color] of lit) canvas.set(x, y, color);
}

export const GIANT_FRAME = { width: 470, height: 290, originX: 90, originY: 282 } as const;
export const GIANTS = 2;

/** O tronco enorme e quase preto que emoldura a tela, com um galho por cima e luz quente na beirada. */
export function drawGiantTree(kind: number): PixelCanvas {
  const canvas = new PixelCanvas(GIANT_FRAME.width, GIANT_FRAME.height, GIANT_FRAME.originX, GIANT_FRAME.originY);
  const next = random(kind * 17 + 5);
  const dark = '#0d1416';
  canvas.polygon(
    [
      [-74, 4],
      [-52, -34],
      [-46, -110],
      [-58, -200],
      [-66, -290],
      [26, -290],
      [22, -240],
      [14, -190],
      [12, -120],
      [22, -58],
      [44, -18],
      [66, 4],
    ],
    dark,
  );
  // Forquilha: o galho grosso sobe e atravessa o alto da tela.
  const arch: readonly Point[] = [
    [2, -150],
    [20, -196],
    [50, -232],
    [88, -258],
    [140, -270],
    [205, -264],
    [262, -252],
    [330, -258],
    [372, -268],
  ];
  canvas.path(arch, 40, 3, dark);
  for (const [i, lean, size] of [
    [4, 0.5, 46],
    [5, 0.35, 64],
    [5, -0.9, 40],
    [6, 0.65, 52],
    [7, 0.3, 40],
  ] as const) {
    let [x, y] = arch[i]!;
    let angle = lean;
    for (let part = 0; part < 6; part++) {
      angle += (next() - 0.5) * 0.9;
      const to: Point = [x + Math.cos(angle) * (size / 5), y + Math.sin(angle) * (size / 5)];
      canvas.stroke([x, y], to, 4 - part * 0.5, 3 - part * 0.4, dark);
      if (part % 2) canvas.stroke(to, [to[0] + 6 + next() * 10, to[1] + 4 + next() * 12], 1, 1, dark);
      [x, y] = to;
    }
  }
  bark(canvas, kind + 31, -14, 4, 130, 290, ['#05080a', '#05080a', '#182428', '#22343a', '#28201d', '#2b2438']);
  bark(canvas, kind + 77, 90, -225, 210, 60, ['#05080a', '#1c292d', '#2b2438']);
  // Sulcos fundos.
  for (const x of [-44, -28, -12, 2])
    canvas.path(
      [
        [x - 14, 2],
        [x, -60],
        [x - 3, -150],
        [x - 10, -285],
      ],
      2,
      1,
      '#040708',
    );
  const warm = ['#f0924a', '#d8743a', '#a8532a', '#6b3520', '#3a211b'];
  rimLight(canvas, [6, -215, 70, 4], [1, 0], 13, warm);
  rimLight(canvas, [20, -262, 120, -150], [0, 1], 9, warm);
  return canvas;
}

/** Cruz entalhada na pedra, com a copa em laços da referência. */
function carving(canvas: PixelCanvas, x: number, y: number, light: string, dark: string): void {
  for (const [dx, color] of [
    [1, dark],
    [0, light],
  ] as const) {
    canvas.rect(x + dx - 1, y, 2, 40, color);
    for (const [lx, ly, r] of [
      [-8, 0, 4],
      [8, 0, 4],
      [-5, -7, 4],
      [5, -7, 4],
      [0, -2, 5],
    ] as const) {
      for (let a = 0; a < 20; a++) {
        const t = (a / 20) * Math.PI * 2;
        canvas.set(x + dx + lx + Math.cos(t) * r, y + ly + Math.sin(t) * r, color);
      }
    }
    canvas.polygon(
      [
        [x + dx - 6, y + 46],
        [x + dx - 3, y + 38],
        [x + dx + 3, y + 38],
        [x + dx + 6, y + 46],
      ],
      color,
    );
  }
}

function monument(canvas: PixelCanvas, x: number, ground: number, seed: number): void {
  const face = stone(STONE, seed);
  const [deep, dark, , light, shine] = STONE;
  // Base de tijolos, com a lateral na sombra.
  canvas.rect(x + 64, ground - 57, 18, 60, deep);
  canvas.polygon(
    [
      [x, ground + 3],
      [x, ground - 57],
      [x + 64, ground - 57],
      [x + 64, ground + 3],
    ],
    face,
  );
  for (let row = 0; row < 5; row++) {
    const y = ground - 57 + row * 12;
    canvas.rect(x, y, 65, 1, deep);
    canvas.rect(x + 1, y + 1, 40 + ((row * 17) % 22), 1, light);
    for (let joint = (row % 2) * 14 + 16; joint < 62; joint += 27) canvas.rect(x + joint, y, 1, 12, deep);
  }
  canvas.rect(x + 2, ground - 58, 64, 2, '#a9c9b4');
  // Degrau.
  canvas.rect(x + 60, ground - 72, 12, 14, deep);
  canvas.polygon(
    [
      [x + 6, ground - 59],
      [x + 6, ground - 72],
      [x + 60, ground - 72],
      [x + 60, ground - 59],
    ],
    face,
  );
  canvas.rect(x + 8, ground - 73, 54, 2, '#a9c9b4');
  canvas.rect(x + 34, ground - 71, 1, 12, dark);
  // Placa alta com topo em arco.
  const top = ground - 176;
  canvas.rect(x + 52, top + 8, 9, 96, deep);
  canvas.polygon(
    [
      [x + 10, ground - 74],
      [x + 10, top + 8],
      [x + 20, top + 1],
      [x + 42, top],
      [x + 53, top + 7],
      [x + 53, ground - 74],
    ],
    face,
  );
  canvas.stroke([x + 10, top + 9], [x + 10, ground - 75], 1, 1, shine);
  // Arco e moldura rebaixados.
  for (let a = 0; a <= 30; a++) {
    const t = Math.PI + (a / 30) * Math.PI;
    canvas.rect(x + 31 + Math.cos(t) * 20, top + 30 + Math.sin(t) * 13, 2, 3, deep);
    canvas.set(x + 31 + Math.cos(t) * 17, top + 33 + Math.sin(t) * 12, light);
  }
  for (const [side, color] of [
    [14, deep],
    [48, light],
  ] as const)
    canvas.rect(x + side, top + 30, 1, 64, color);
  canvas.rect(x + 14, top + 94, 35, 1, light);
  carving(canvas, x + 31, top + 42, '#5f8580', deep);
  // O sol encosta no alto da pedra.
  for (let i = 0; i < 24; i++)
    canvas.rect(x + 18 + i, top + Math.floor(grain(i, 1, 3) * 2), 1, 2, i % 5 ? '#d8743a' : '#f0a05a');
  canvas.stroke([x + 50, top + 20], [x + 44, top + 44], 1, 1, deep);
}

/** Lápide arredondada com o dorso na sombra. */
function roundTomb(
  canvas: PixelCanvas,
  x: number,
  ground: number,
  width: number,
  height: number,
  shades: Shades,
  seed: number,
): void {
  const [deep, dark, , light, shine] = shades;
  const arch = (dx: number, grow: number): Point[] =>
    Array.from({ length: 13 }, (_, i) => {
      const t = Math.PI + (i / 12) * Math.PI;
      return [
        x + dx + width / 2 + (Math.cos(t) * width) / 2,
        ground - height + width / 2.6 + Math.sin(t) * (width / 2.6) - grow,
      ];
    });
  canvas.polygon([[x + 5, ground + 3], ...arch(5, 2), [x + width + 5, ground + 3]], deep);
  canvas.polygon([[x, ground + 3], ...arch(0, 0), [x + width, ground + 3]], stone(shades, seed));
  for (const [px, py] of arch(0, 0).slice(0, 8)) canvas.rect(px, py, 2, 1, shine);
  canvas.stroke([x, ground - height + width / 2.6], [x, ground], 1, 1, light);
  // Inscrição gasta.
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < width - 14; i++) {
      if (grain(i, row, seed) > 0.42) canvas.set(x + 7 + i, ground - height * 0.66 + row * 4, row % 2 ? light : shine);
    }
  }
  canvas.stroke([x + width - 6, ground - height * 0.8], [x + width - 9, ground - 6], 1, 1, dark);
  canvas.stroke([x + width - 9, ground - 20], [x + width - 3, ground - 30], 1, 1, deep);
}

/** Laje pontuda, acesa pelo sol. */
function pointedSlab(canvas: PixelCanvas, x: number, ground: number, shades: Shades, seed: number): void {
  const [deep, dark, , , shine] = shades;
  const body = (dx: number): Point[] => [
    [x + dx, ground + 3],
    [x + dx + 1, ground - 56],
    [x + dx + 12, ground - 78],
    [x + dx + 24, ground - 58],
    [x + dx + 26, ground + 3],
  ];
  canvas.polygon(body(-5), deep);
  canvas.polygon(body(0), stone(shades, seed));
  canvas.path(
    [
      [x + 1, ground - 2],
      [x + 2, ground - 55],
      [x + 12, ground - 76],
    ],
    2,
    2,
    dark,
  );
  canvas.path(
    [
      [x + 13, ground - 76],
      [x + 24, ground - 57],
      [x + 25, ground],
    ],
    1,
    1,
    shine,
  );
  for (const [y, w] of [
    [-44, 10],
    [-38, 7],
    [-30, 12],
    [-24, 8],
    [-16, 11],
  ] as const)
    canvas.stroke([x + 8, ground + y], [x + 8 + w, ground + y + 2], 1, 1, deep);
}

/** Cruz pesada e torta, com a face lateral na sombra. */
function heavyCross(
  canvas: PixelCanvas,
  x: number,
  ground: number,
  height: number,
  thick: number,
  tilt: number,
  shades: Shades,
): void {
  const [deep, dark, middle, light] = shades;
  const at = (t: number): Point => [x + tilt * t, ground - height * t];
  const arm = at(0.72);
  const reach = height * 0.3;
  for (const [dx, color, width] of [
    [thick * 0.35, deep, thick],
    [0, middle, thick],
    [-thick * 0.2, dark, thick * 0.35],
  ] as const) {
    canvas.polygon(
      [
        [x + dx - width / 2, ground + 3],
        [at(1)[0] + dx - width / 2, at(1)[1]],
        [at(1)[0] + dx + width / 2, at(1)[1]],
        [x + dx + width / 2, ground + 3],
      ],
      color,
    );
  }
  const [ax, ay] = arm;
  const slope = tilt * 0.08;
  const bar = (dy: number, size: number, color: string) =>
    canvas.polygon(
      [
        [ax - reach, ay - size / 2 + slope + dy],
        [ax + reach, ay - size / 2 - slope + dy],
        [ax + reach, ay + size / 2 - slope + dy],
        [ax - reach, ay + size / 2 + slope + dy],
      ],
      color,
    );
  bar(2, thick * 0.95, deep);
  bar(0, thick * 0.8, middle);
  bar(-thick * 0.35, 1.5, light);
  canvas.stroke([at(1)[0] - thick / 2, at(1)[1]], [at(1)[0] + thick / 2, at(1)[1]], 1, 1, light);
}

/** Pedestal com a lápide trabalhada em cima. */
function pedestalTomb(canvas: PixelCanvas, x: number, ground: number, seed: number): void {
  const face = stone(STONE, seed);
  const [deep, , , light] = STONE;
  for (const [dx, y, width, height] of [
    [0, 14, 46, 17],
    [4, 24, 38, 11],
  ] as const) {
    canvas.rect(x + dx + 5, ground - y, width, height, deep);
    canvas.polygon(
      [
        [x + dx, ground - y],
        [x + dx + width, ground - y],
        [x + dx + width, ground - y + height],
        [x + dx, ground - y + height],
      ],
      face,
    );
    canvas.rect(x + dx, ground - y, width, 1, '#7fa48f');
  }
  roundTomb(canvas, x + 7, ground - 24, 30, 44, STONE, seed + 2);
  canvas.stroke([x + 12, ground - 26], [x + 34, ground - 26], 1, 1, light);
}

/** Monte de pedra e terra, azulado onde a luz resvala. */
function mound(canvas: PixelCanvas, x: number, ground: number, width: number, height: number, seed: number): void {
  const points: Point[] = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    return [x + width * t, ground - Math.sin(t * Math.PI) ** 0.8 * height * (0.75 + patches(i * 0.7, 0, seed) * 0.5)];
  });
  canvas.polygon([[x, ground + 20], ...points, [x + width, ground + 20]], (px, py) => {
    const n = patches(px / 14 + py / 9, py / 4, seed) + (grain(px, py, seed) - 0.5) * 0.14;
    return n > 0.78 ? '#4b6468' : n > 0.64 ? '#2c3f52' : n > 0.42 ? '#151c24' : '#0a0e12';
  });
}

/** Capim queimado em moitas: escuro e alto atrás, aceso e baixo na frente. A luz vem em clareiras. */
function grassBand(canvas: PixelCanvas, width: number, ground: number, seed: number): void {
  for (let pass = 0; pass < 4; pass++) {
    for (let x = 0; x < width; x++) {
      const light = patches((x / width) * 14, 0, seed, 14);
      const clump = patches((x / width) * 96, pass, seed + 2, 96);
      if (grain(x, pass, seed) > 0.72) continue;
      const colors = light > 0.42 ? DRY_BRIGHT : DRY_DARK;
      const height = (4 + clump * 17) * (1 - pass * 0.2) * (0.5 + grain(x, pass + 9, seed) * 0.7);
      const base = ground + pass * 2;
      const lean = (grain(x, pass + 20, seed) - 0.5) * 5;
      const tone = Math.min(
        4,
        Math.max(0, pass + Math.floor(grain(x, pass + 30, seed) * 2.4) - (light > 0.42 ? 0 : 1)),
      );
      canvas.stroke([x, base], [x + lean, base - height], 1, 1, colors[tone]!);
      if (grain(x, pass + 40, seed) > 0.72)
        canvas.rect(x + lean - 1, base - height, 2, 1, colors[Math.min(4, tone + 1)]!);
    }
  }
}

/** Chão de terra e lascas de pedra, em faixas deitadas. */
function groundBand(canvas: PixelCanvas, width: number, top: number, bottom: number, seed: number): void {
  for (let y = top; y < bottom; y++) {
    const depth = (y - top) / 40;
    for (let x = 0; x < width; x++) {
      const light = patches((x / width) * 14, 0, 7, 14);
      const n = patches((x / width) * 120, y / 2.2, seed, 120) + (grain(x, y, seed) - 0.5) * 0.15 - depth;
      const warm = light > 0.42;
      canvas.set(
        x,
        y,
        n > 0.72
          ? warm
            ? '#b87437'
            : '#3d565a'
          : n > 0.5
            ? warm
              ? '#6f5e40'
              : '#26383c'
            : n > 0.2
              ? '#1b2528'
              : '#0b1012',
      );
    }
  }
}

const TOMB_SHAPES = ['round', 'point', 'block', 'cross'] as const;

function silhouette(
  canvas: PixelCanvas,
  kind: (typeof TOMB_SHAPES)[number],
  x: number,
  ground: number,
  size: number,
  color: string,
): void {
  if (kind === 'cross') {
    canvas.rect(x - size * 0.07, ground - size, size * 0.14, size, color);
    canvas.rect(x - size * 0.26, ground - size * 0.76, size * 0.52, size * 0.13, color);
    return;
  }
  const half = size * 0.27;
  canvas.rect(x - half, ground - size * 0.7, half * 2, size * 0.7, color);
  if (kind === 'round') canvas.ellipse(x, ground - size * 0.7, half, half, color);
  else if (kind === 'point')
    canvas.polygon(
      [
        [x - half, ground - size * 0.69],
        [x, ground - size],
        [x + half, ground - size * 0.69],
      ],
      color,
    );
  else {
    canvas.rect(x - half * 0.6, ground - size, half * 1.2, size * 0.4, color);
    canvas.rect(x - half * 1.3, ground - size * 0.2, half * 2.6, size * 0.2, color);
  }
}

export function paintFar(): PixelCanvas {
  const width = FAR_WIDTH;
  const canvas = new PixelCanvas(width, HEIGHT);
  const monastery = COLORS.far;
  seamless(width, (o) => {
    // O mosteiro quase some na névoa: nave, torre do sino e agulhas.
    canvas.rect(o + 250, 158, 150, 90, monastery);
    canvas.polygon(
      [
        [o + 244, 159],
        [o + 325, 122],
        [o + 406, 159],
      ],
      monastery,
    );
    for (const [x, top, w] of [
      [262, 98, 22],
      [366, 66, 30],
      [318, 110, 14],
    ] as const) {
      canvas.rect(o + x, top, w, 120, monastery);
      canvas.polygon(
        [
          [o + x - 3, top],
          [o + x + w / 2, top - w * 1.7],
          [o + x + w + 3, top],
        ],
        monastery,
      );
    }
    canvas.rect(o + 375, 78, 12, 18, COLORS.sky[5]!);
    canvas.ellipse(o + 381, 78, 6, 6, COLORS.sky[5]!);
    for (const x of [292, 308, 338, 352]) canvas.rect(o + x, 176, 5, 22, COLORS.sky[3]!);
    for (const [x, r, h] of [
      [90, 190, 36],
      [330, 230, 24],
      [560, 170, 44],
      [780, 200, 32],
      [950, 150, 42],
    ] as const)
      canvas.ellipse(o + x, 250, r, h, COLORS.hill);
  });
  const next = random(29);
  // Duas fileiras de túmulos engolidos pela névoa.
  for (const [count, color, ground, size] of [
    [13, COLORS.hill, 226, 46],
    [11, COLORS.near, 238, 58],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const x = ((i + next() * 0.8) / count) * width;
      const kind = TOMB_SHAPES[Math.floor(next() * TOMB_SHAPES.length)]!;
      const tall = size * (0.7 + next() * 0.7);
      seamless(width, (o) => silhouette(canvas, kind, o + x, ground + 6, tall, color));
    }
    for (let x = 0; x < width; x++) {
      const rise = patches((x / width) * 40, 0, count, 40) * 12 + grain(x, 2, count) * 6;
      canvas.rect(x, ground - rise, 1, HEIGHT - ground + rise, color);
    }
  }
  return canvas;
}

export function paintMiddle(): PixelCanvas {
  const ground = MIDDLE_GROUND;
  const canvas = new PixelCanvas(WIDTH, HEIGHT);
  groundBand(canvas, WIDTH, ground, 300, 13);
  canvas.rect(0, 300, WIDTH, HEIGHT - 300, '#0b1012');
  seamless(WIDTH, (o) => {
    pointedSlab(canvas, o + 118, ground, SUNLIT, 4);
    pedestalTomb(canvas, o + 262, ground, 11);
    heavyCross(canvas, o + 334, ground - 58, 40, 5, 1, STONE);
    roundTomb(canvas, o + 314, ground, 37, 66, MOSS, 21);
    monument(canvas, o + 428, ground, 8);
    heavyCross(canvas, o + 588, ground, 78, 12, 6, INDIGO);
    heavyCross(canvas, o + 648, ground, 74, 4, -1, SUNLIT);
    heavyCross(canvas, o + 704, ground, 58, 7, -6, INDIGO);
    mound(canvas, o + 655, ground + 4, 120, 26, 3);
    roundTomb(canvas, o + 812, ground, 44, 58, STONE, 34);
    pointedSlab(canvas, o + 884, ground, STONE, 17);
    heavyCross(canvas, o + 958, ground, 92, 11, -8, STONE);
    pedestalTomb(canvas, o + 1018, ground, 51);
    roundTomb(canvas, o + 1108, ground, 34, 52, SUNLIT, 61);
    mound(canvas, o + 1150, ground + 4, 170, 34, 9);
    heavyCross(canvas, o + 1218, ground - 18, 62, 7, 7, INDIGO);
    monument(canvas, o + 1370, ground, 40);
    pointedSlab(canvas, o + 1492, ground, MOSS, 71);
    heavyCross(canvas, o + 1560, ground, 66, 5, 3, SUNLIT);
    roundTomb(canvas, o + 1606, ground, 40, 70, STONE, 81);
    heavyCross(canvas, o + 1706, ground, 84, 13, -5, INDIGO);
    pedestalTomb(canvas, o + 1776, ground, 91);
    mound(canvas, o + 1838, ground + 4, 140, 24, 15);
    heavyCross(canvas, o + 1960, ground, 60, 6, 6, STONE);
  });
  grassBand(canvas, WIDTH, ground + 1, 7);
  return canvas;
}

/** Faixa de névoa em pedaços, que passa devagar na frente dos túmulos. */
export function paintFog(): PixelCanvas {
  const width = 512;
  const canvas = new PixelCanvas(width, 128);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < 128; y++) {
      const slip = y + grain(x, 0, 2) * 5;
      const body = 1 - Math.abs(slip - 62) / 52;
      const n = patches((x / width) * 6, slip / 26, 51, 6) * 0.7 + patches((x / width) * 20, slip / 9, 52, 20) * 0.3;
      if (body * 0.75 + n * 0.6 > 0.84) canvas.set(x, y, COLORS.mist);
    }
  }
  return canvas;
}
