import { PixelCanvas, type Point } from '../art/PixelCanvas';

// Cenário provisório da fase 1: um cemitério com névoa diante do mosteiro.
// Guia visual: o primeiro quadro de references/cenarios-por-fase.jpg.
// O capim seco é ocre apagado de propósito: laranja vivo fica reservado para perigo.

const C = {
  sky: ['#2c5557', '#3b696a', '#4f8180', '#679994', '#84b1a8', '#a3c6b8', '#bcd6c6'],
  cloudLight: '#c9dfcf',
  monastery: '#76a39c',
  hill: '#6a9892',
  farTree: '#5f8e89',
  grave: '#426a6a',
  graveLight: '#628d88',
  graveDark: '#345657',
  midGround: '#3b6061',
  dryGrass: '#8b7440',
  dryGrassLight: '#b89a55',
  nearTree: '#365a5b',
  nearTreeLight: '#4a7070',
};

// Potências de 2: assim a placa de vídeo repete a imagem sem esticar os pixels.
const LAYER_WIDTH = 1024;
const LAYER_HEIGHT = 512;

/** Sorteio com semente: o cenário é sempre o mesmo. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Desenha três vezes lado a lado, para a imagem se repetir sem emenda. */
function seamless(width: number, draw: (offset: number) => void): void {
  for (const offset of [-width, 0, width]) draw(offset);
}

function branch(
  canvas: PixelCanvas,
  next: () => number,
  from: Point,
  angle: number,
  length: number,
  width: number,
  color: string,
): void {
  const to: Point = [from[0] + Math.cos(angle) * length, from[1] + Math.sin(angle) * length];
  canvas.stroke(from, to, width, width * 0.7, color);
  if (length < 7) return;
  const forks = length > 24 ? 3 : 2;
  for (let i = 0; i < forks; i++) {
    const turn = (i / (forks - 1) - 0.5) * 1.5 + (next() - 0.5) * 0.7;
    branch(canvas, next, to, angle + turn, length * (0.58 + next() * 0.2), width * 0.62, color);
  }
}

function tree(canvas: PixelCanvas, seed: number, x: number, ground: number, size: number, color: string): void {
  branch(canvas, random(seed), [x, ground], -Math.PI / 2 + 0.08, size, size / 5, color);
  for (const side of [-1, 1])
    canvas.stroke([x, ground - size * 0.25], [x + side * size * 0.26, ground + 1], size / 7, 2, color);
}

function cross(canvas: PixelCanvas, x: number, ground: number, height: number, tilt: number): void {
  const top: Point = [x + tilt, ground - height];
  const arm: Point = [x + tilt * 0.7, ground - height * 0.7];
  canvas.stroke([x, ground], top, 5, 5, C.graveDark);
  canvas.stroke([arm[0] - 7, arm[1] + tilt * 0.4], [arm[0] + 7, arm[1] - tilt * 0.4], 4, 4, C.graveDark);
  canvas.stroke([x - 1, ground], [top[0] - 1, top[1]], 1, 1, C.graveLight);
}

function tombstone(canvas: PixelCanvas, x: number, ground: number, width: number, height: number): void {
  const radius = width / 2;
  canvas.rect(x, ground - height + radius, width, height - radius, C.grave);
  canvas.ellipse(x + radius, ground - height + radius, radius, radius, C.grave);
  canvas.stroke([x, ground - height + radius], [x, ground], 1, 1, C.graveLight);
  canvas.rect(x + width - 3, ground - height + radius, 3, height - radius, C.graveDark);
  for (let y = ground - height + radius; y < ground - 8; y += 5) canvas.rect(x + 5, y, width - 11, 1, C.graveDark);
}

function monument(canvas: PixelCanvas, x: number, ground: number): void {
  for (const [dx, y, width, height] of [
    [0, 12, 54, 12],
    [6, 24, 42, 12],
    [13, 92, 28, 68],
    [10, 98, 34, 7],
  ] as const) {
    canvas.rect(x + dx, ground - y, width, height, C.grave);
    canvas.rect(x + dx, ground - y, width, 1, C.graveLight);
    canvas.rect(x + dx, ground - y, 1, height, C.graveLight);
    canvas.rect(x + dx + width - 5, ground - y + 1, 5, height - 1, C.graveDark);
  }
  canvas.polygon(
    [
      [x + 10, ground - 98],
      [x + 27, ground - 110],
      [x + 44, ground - 98],
    ],
    C.grave,
  );
  canvas.stroke([x + 27, ground - 82], [x + 27, ground - 56], 2, 2, C.graveDark);
  canvas.stroke([x + 20, ground - 74], [x + 34, ground - 74], 2, 2, C.graveDark);
}

function grassRow(canvas: PixelCanvas, seed: number, width: number, ground: number): void {
  const next = random(seed);
  for (let x = 0; x < width; x += 2) {
    const height = 2 + next() * 7 * (0.5 + 0.5 * Math.sin((x / width) * Math.PI * 6));
    canvas.stroke(
      [x, ground],
      [x + next() * 4 - 2, ground - height],
      1,
      1,
      next() > 0.65 ? C.dryGrassLight : C.dryGrass,
    );
  }
}

export function paintSky(): PixelCanvas {
  const canvas = new PixelCanvas(800, 360);
  const bands = C.sky.length - 1;
  for (let y = 0; y < 360; y++) {
    // Mistura em xadrez entre uma faixa e outra, como nos jogos antigos.
    const level = Math.min(bands, (y / 270) * bands);
    for (let x = 0; x < 800; x++) {
      const threshold = ((x % 2) * 2 + (y % 2) * 3) % 4;
      const index = Math.min(bands, Math.floor(level + (threshold + 0.5) / 4));
      canvas.set(x, y, C.sky[index]!);
    }
  }
  const next = random(11);
  for (let i = 0; i < 46; i++) {
    const y = 40 + next() * 190;
    const tone = Math.min(bands, Math.floor((y / 270) * bands) + 1);
    const x = next() * 800;
    for (let puff = 0; puff < 6; puff++) {
      // Mais claro no centro do céu, onde a luz atravessa a névoa.
      const bright = puff >= 4 && Math.abs(x - 400) < 220 ? 1 : 0;
      const color = C.sky[Math.min(bands, tone + bright)]!;
      canvas.ellipse(x + (next() - 0.5) * 110, y + (next() - 0.5) * 14, 16 + next() * 34, 2 + next() * 6, color);
    }
  }
  return canvas;
}

export function paintFar(): PixelCanvas {
  const width = LAYER_WIDTH;
  const canvas = new PixelCanvas(width, LAYER_HEIGHT);
  seamless(width, (o) => {
    // Mosteiro ao longe: nave, torre do sino e agulhas.
    canvas.rect(o + 250, 168, 150, 80, C.monastery);
    canvas.polygon(
      [
        [o + 244, 169],
        [o + 325, 132],
        [o + 406, 169],
      ],
      C.monastery,
    );
    for (const [x, top, w] of [
      [262, 108, 22],
      [366, 76, 30],
      [318, 120, 14],
    ] as const) {
      canvas.rect(o + x, top, w, 120, C.monastery);
      canvas.polygon(
        [
          [o + x - 3, top],
          [o + x + w / 2, top - w * 1.7],
          [o + x + w + 3, top],
        ],
        C.monastery,
      );
    }
    canvas.rect(o + 375, 88, 12, 18, C.sky[4]!);
    canvas.ellipse(o + 381, 88, 6, 6, C.sky[4]!);
    for (const x of [292, 308, 338, 352]) canvas.rect(o + x, 186, 5, 22, C.sky[4]!);
    for (const [x, r, h] of [
      [90, 190, 46],
      [330, 230, 34],
      [560, 170, 52],
      [780, 200, 42],
      [950, 150, 50],
    ] as const)
      canvas.ellipse(o + x, 262, r, h, C.hill);
    tree(canvas, 5, o + 70, 240, 44, C.farTree);
    tree(canvas, 23, o + 190, 246, 34, C.farTree);
    tree(canvas, 31, o + 500, 240, 50, C.farTree);
    tree(canvas, 13, o + 690, 246, 38, C.farTree);
    tree(canvas, 57, o + 860, 240, 48, C.farTree);
  });
  canvas.rect(0, 255, width, LAYER_HEIGHT - 255, C.hill);
  return canvas;
}

export function paintMiddle(): PixelCanvas {
  const width = LAYER_WIDTH;
  const ground = 262;
  const canvas = new PixelCanvas(width, LAYER_HEIGHT);
  seamless(width, (o) => {
    tombstone(canvas, o + 40, ground, 22, 40);
    cross(canvas, o + 96, ground, 42, 3);
    tombstone(canvas, o + 150, ground, 28, 52);
    monument(canvas, o + 262, ground);
    cross(canvas, o + 370, ground, 34, -5);
    tombstone(canvas, o + 420, ground, 20, 32);
    tombstone(canvas, o + 448, ground, 24, 44);
    cross(canvas, o + 530, ground, 52, 2);
    tombstone(canvas, o + 600, ground, 30, 58);
    cross(canvas, o + 664, ground, 30, 6);
    tombstone(canvas, o + 730, ground, 24, 36);
    tombstone(canvas, o + 764, ground, 20, 50);
    cross(canvas, o + 830, ground, 46, -3);
    tombstone(canvas, o + 890, ground, 30, 42);
    cross(canvas, o + 965, ground, 36, 4);
  });
  canvas.rect(0, ground, width, LAYER_HEIGHT - ground, C.midGround);
  grassRow(canvas, 7, width, ground + 1);
  return canvas;
}

export function paintNear(): PixelCanvas {
  const width = LAYER_WIDTH;
  const canvas = new PixelCanvas(width, LAYER_HEIGHT);
  seamless(width, (o) => {
    tree(canvas, 41, o + 150, 300, 84, C.nearTree);
    tree(canvas, 77, o + 640, 300, 96, C.nearTree);
    for (const x of [144, 632]) canvas.stroke([o + x, 296], [o + x + 2, 238], 2, 1, C.nearTreeLight);
  });
  return canvas;
}

/** Faixa de névoa em pedaços, que passa devagar na frente dos túmulos. */
export function paintFog(): PixelCanvas {
  const width = 512;
  const canvas = new PixelCanvas(width, 128);
  const next = random(19);
  for (let i = 0; i < 34; i++) {
    const x = next() * width;
    const y = 30 + next() * 40;
    const rx = 30 + next() * 70;
    const ry = 3 + next() * 7;
    seamless(width, (o) => canvas.ellipse(o + x, y, rx, ry, C.cloudLight));
  }
  return canvas;
}
