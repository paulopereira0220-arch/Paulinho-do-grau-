import { PixelCanvas, type Point } from '../art/PixelCanvas';
import type { HeroPart } from './heroParts';
import type { HeroPose } from './heroPoses';

/** Tamanho de cada quadro e posição do chão dentro dele. */
export const HERO_FRAME = { width: 96, height: 84, originX: 48, originY: 80 } as const;

const C = {
  coat: '#1d1a24',
  coatDeep: '#0f0d14',
  coatLight: '#37323f',
  red: '#a01414',
  redDeep: '#690d05',
  redLight: '#cf3424',
  skin: '#dba76b',
  skinLight: '#f3cf94',
  skinDeep: '#8f5a2e',
  fur: '#5d6352',
  furLight: '#868c75',
  furDeep: '#3a3f35',
  boot: '#352d27',
  bootLight: '#5f5144',
  bootDeep: '#1f1915',
  hair: '#121018',
  hairLight: '#3b3850',
  horn: '#241f2b',
  hornLight: '#6a6275',
  claw: '#0b090d',
  rim: '#c4e2ec',
  rimShade: '#587c8b',
};

/** Cotovelo ou joelho: o ponto que liga dois segmentos de tamanho fixo. */
function joint([x1, y1]: Point, [x2, y2]: Point, length: number, bend: 1 | -1): Point {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.max(0.01, Math.hypot(dx, dy));
  const rise = Math.sqrt(Math.max(0, length * length - (distance / 2) ** 2)) * bend;
  return [(x1 + x2) / 2 - (dy / distance) * rise, (y1 + y2) / 2 + (dx / distance) * rise];
}

function drawLeg(canvas: PixelCanvas, hip: Point, foot: Point, near: boolean): void {
  const ankle: Point = [foot[0], foot[1] - 2];
  const knee = joint(hip, ankle, 10.9, -1);
  const base = near ? C.boot : C.bootDeep;
  canvas.stroke(hip, knee, 7, 5.5, base);
  canvas.stroke(knee, ankle, 5.5, 3.6, base);
  // Bota com bico comprido e pontudo.
  canvas.polygon(
    [
      [foot[0] - 2, foot[1] - 4],
      [foot[0] + 2, foot[1] - 4],
      [foot[0] + 7, foot[1] - 1],
      [foot[0] - 2, foot[1] - 1],
    ],
    base,
  );
  canvas.set(foot[0] + 7, foot[1] - 2, base);
  if (!near) return;
  // Placas em relevo: joelheira e riscos cruzados.
  canvas.rect(knee[0] - 1, knee[1] - 2, 3, 3, C.bootLight);
  const along = (from: Point, to: Point, t: number): Point => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
  ];
  for (const [from, to, t] of [
    [hip, knee, 0.45],
    [knee, ankle, 0.5],
    [knee, ankle, 0.85],
  ] as const) {
    const [x, y] = along(from, to, t);
    canvas.stroke([x - 2, y - 1], [x + 1, y + 1], 1, 1, C.bootLight);
  }
  canvas.stroke([foot[0] - 1, foot[1] - 3], [foot[0] + 4, foot[1] - 2], 1, 1, C.bootLight);
}

function drawArm(canvas: PixelCanvas, shoulder: Point, hand: Point, near: boolean): void {
  const elbow = joint(shoulder, hand, 8, 1);
  const dx = hand[0] - elbow[0];
  const dy = hand[1] - elbow[1];
  const length = Math.max(0.01, Math.hypot(dx, dy));
  const ux = dx / length;
  const uy = dy / length;
  canvas.stroke(elbow, hand, 4, 3, near ? C.skin : C.skinDeep);
  if (near) canvas.stroke([elbow[0] - 1, elbow[1]], [hand[0] - 1, hand[1]], 1, 1, C.skinLight);
  // Quatro garras abertas em leque.
  for (const spread of [-0.75, -0.25, 0.25, 0.75]) {
    const cx = ux * Math.cos(spread) - uy * Math.sin(spread);
    const cy = ux * Math.sin(spread) + uy * Math.cos(spread);
    canvas.stroke([hand[0] + cx, hand[1] + cy], [hand[0] + cx * 3, hand[1] + cy * 3], 1, 1, near ? C.skin : C.skinDeep);
    canvas.stroke([hand[0] + cx * 4, hand[1] + cy * 4], [hand[0] + cx * 6, hand[1] + cy * 6], 1, 1, C.claw);
  }
  // Manga do casaco, rasgada logo abaixo do cotovelo.
  canvas.stroke(shoulder, elbow, 7, 6, near ? C.coat : C.coatDeep);
  for (const side of [-2, 0, 2]) {
    canvas.stroke(
      [elbow[0] - uy * side, elbow[1] + ux * side],
      [elbow[0] + ux * (side ? 4 : 2) - uy * side, elbow[1] + uy * (side ? 4 : 2) + ux * side],
      2,
      1,
      near ? C.coat : C.coatDeep,
    );
  }
  if (near) canvas.stroke([shoulder[0] - 2, shoulder[1]], [elbow[0] - 2, elbow[1] - 1], 1, 1, C.coatLight);
}

/** Parte do casaco entre dois pontos do ombro/cintura, terminando em pontas rasgadas. */
function drawCoat(canvas: PixelCanvas, { hip, coat, spread, wave, flutter }: HeroPose, chest: Point): void {
  const [hx, hy] = hip;
  // Com vento, a barra inclina: a ponta de trás sobe e o casaco voa como uma bandeira.
  const wind = Math.abs(coat[0]);
  const left: Point = [hx - 15 - spread + coat[0], -5 + coat[1] - wind * 0.45];
  const right: Point = [hx + 12 + spread + coat[0] * 0.85, -7 + coat[1] + wind * 0.25];
  const hem: Point[] = [];
  const teeth = 6;
  for (let i = 0; i <= teeth * 2; i++) {
    const t = i / (teeth * 2);
    const long = i % 2 === 0;
    // O meio da barra pende mais que as pontas quando o casaco abre.
    const sag = Math.sin(t * Math.PI) * spread * 0.5;
    // A onda corre da frente para a barra de trás, que balança mais.
    const ripple = flutter * (0.35 + t * 0.65);
    hem.push([
      right[0] + (left[0] - right[0]) * t + Math.cos(wave - t * 5) * ripple * 0.5,
      right[1] + (left[1] - right[1]) * t + sag + (long ? 3 - (i % 3) : -5) + Math.sin(wave - t * 5) * ripple,
    ]);
  }
  canvas.polygon(
    [[chest[0] - 7, chest[1] + 1], [chest[0] + 6, chest[1] + 1], [hx + 6, hy], ...hem, [hx - 7, hy]],
    C.coatDeep,
  );
  // Dobras do tecido.
  for (const [t, color] of [
    [2, C.coat],
    [6, C.coat],
    [9, C.coatLight],
    [11, C.coat],
  ] as const) {
    const end = hem[t]!;
    canvas.stroke([hx + 4 - t * 0.9, hy + 2], end, 2, 1, color);
  }
}

function drawTorso(canvas: PixelCanvas, { hip, coat }: HeroPose, chest: Point): void {
  const [hx, hy] = hip;
  const [cx, cy] = chest;
  canvas.polygon(
    [
      [cx - 7, cy],
      [cx + 6, cy],
      [hx + 4, hy + 2],
      [hx - 5, hy + 2],
    ],
    C.coat,
  );
  // Peça vermelha com decote de pele, terminando em ponta rasgada entre as pernas.
  const sway = coat[0] * 0.25;
  canvas.polygon(
    [
      [cx - 2, cy + 1],
      [cx + 5, cy + 1],
      [hx + 4, hy - 1],
      [hx + 5 + sway, hy + 5],
      [hx + 2 + sway, hy + 4],
      [hx + 1 + sway, hy + 9],
      [hx - 1 + sway, hy + 4],
      [hx - 2, hy],
    ],
    C.red,
  );
  canvas.polygon(
    [
      [cx - 1, cy],
      [cx + 5, cy],
      [cx + 3, cy + 7],
    ],
    C.skin,
  );
  canvas.stroke([cx + 1, cy + 4], [cx + 3, cy + 4], 1, 1, C.skinLight);
  // Músculos do abdômen.
  canvas.stroke([(cx + hx) / 2 + 1, cy + 6], [hx + 2, hy], 1, 1, C.redDeep);
  for (const y of [7, 10])
    canvas.stroke([cx - 1 + (hx - cx) * (y / 14), cy + y], [cx + (hx - cx) * (y / 14), cy + y], 1, 1, C.redLight);
  // Borda do casaco aberta na frente.
  canvas.stroke([cx - 4, cy + 1], [hx - 4, hy + 3], 4, 4, C.coat);
  canvas.stroke([cx - 3, cy + 3], [hx - 2, hy + 1], 1, 1, C.coatLight);
}

function drawCollar(canvas: PixelCanvas, [cx, cy]: Point): void {
  canvas.ellipse(cx - 1, cy, 9, 4, C.furDeep);
  canvas.ellipse(cx - 1, cy - 1, 8, 3, C.fur);
  // Tufos de pelo para todos os lados.
  const tufts: [number, number, number, number][] = [
    [-7, -1, -12, -3],
    [-8, 1, -12, 2],
    [-6, 2, -8, 6],
    [-3, 2, -4, 5],
    [4, 2, 5, 5],
    [6, 0, 10, 2],
    [6, -2, 10, -5],
    [-6, -3, -9, -7],
  ];
  for (const [x1, y1, x2, y2] of tufts) canvas.stroke([cx + x1, cy + y1], [cx + x2, cy + y2], 2.4, 1, C.fur);
  for (const [x, y] of [
    [-8, -2],
    [-5, -3],
    [-5, 1],
    [-2, 2],
    [3, 1],
    [7, -2],
    [6, 1],
    [-9, 1],
  ] as const) {
    canvas.stroke([cx + x, cy + y], [cx + x - 1, cy + y + 1], 1, 1, C.furLight);
  }
}

function drawHorn(canvas: PixelCanvas, points: readonly Point[], near: boolean): void {
  canvas.path(points, 3.4, 1, C.horn);
  if (!near) return;
  canvas.path(
    points.slice(0, -1).map(([x, y]): Point => [x, y - 1]),
    1,
    1,
    C.hornLight,
  );
}

function drawHead(canvas: PixelCanvas, [hx, hy]: Point, { hair, wave, flutter, blink }: HeroPose): void {
  // Chifres longos: sobem, abrem para trás e enrolam a ponta.
  drawHorn(
    canvas,
    [
      [hx + 2, hy - 4],
      [hx + 5, hy - 9],
      [hx + 10, hy - 11],
      [hx + 14, hy - 8],
      [hx + 14, hy - 4],
    ],
    false,
  );
  // Cabelo de trás, na altura dos ombros.
  canvas.polygon(
    [
      [hx - 4, hy - 5],
      [hx + 3, hy - 5],
      [hx + 3, hy + 4],
      [hx - 3 + hair * 0.5, hy + 7],
      [hx - 6 + hair, hy + 7],
      [hx - 6 + hair * 0.5, hy],
    ],
    C.hair,
  );
  // Mechas soltas que acompanham o vento.
  for (const [row, reach] of [
    [-1, 5],
    [3, 7],
  ] as const) {
    const sway = Math.sin(wave - row) * flutter * 0.5;
    canvas.path(
      [
        [hx - 4, hy + row],
        [hx - 5 + hair * 0.7, hy + row + 3 + sway * 0.5],
        [hx - 5 + hair * 1.3, hy + row + reach + sway + Math.min(0, hair) * 0.8],
      ],
      2,
      1,
      C.hair,
    );
  }
  // Rosto, nariz e queixo.
  canvas.polygon(
    [
      [hx - 2, hy - 3],
      [hx + 4, hy - 3],
      [hx + 4, hy + 1],
      [hx + 2, hy + 4],
      [hx, hy + 4],
      [hx - 2, hy + 1],
    ],
    C.skin,
  );
  canvas.rect(hx + 2, hy - 2, 2, 3, C.skinLight);
  canvas.set(hx + 5, hy, C.skinLight);
  canvas.stroke([hx - 1, hy + 2], [hx, hy + 4], 1, 1, C.skinDeep);
  // Sobrancelha fechada, olhos vermelhos e sorriso de desafio.
  canvas.stroke([hx, hy - 2], [hx + 4, hy - 2], 1, 1, C.hair);
  const eyes = blink ? C.skinDeep : C.redLight;
  canvas.set(hx + 1, hy - 1, eyes);
  canvas.set(hx + 4, hy - 1, eyes);
  canvas.stroke([hx + 1, hy + 2], [hx + 3, hy + 2], 1, 1, C.skinDeep);
  canvas.set(hx + 4, hy + 1, C.skinDeep);
  // Orelha pontuda.
  canvas.stroke([hx - 2, hy], [hx - 6, hy - 3], 2, 1, C.skin);
  // Franja e mechas.
  canvas.polygon(
    [
      [hx - 4, hy - 5],
      [hx + 1, hy - 6],
      [hx + 5, hy - 4],
      [hx + 4, hy - 3],
      [hx - 3, hy - 2],
    ],
    C.hair,
  );
  canvas.stroke([hx - 2, hy - 3], [hx - 2, hy + 4], 2, 1, C.hair);
  canvas.stroke([hx + 4, hy - 4], [hx + 5, hy - 1], 1, 1, C.hair);
  canvas.stroke([hx - 3, hy - 4], [hx, hy - 5], 1, 1, C.hairLight);
  canvas.stroke([hx - 4 + hair * 0.3, hy + 2], [hx - 4 + hair * 0.6, hy + 5], 1, 1, C.hairLight);
  drawHorn(
    canvas,
    [
      [hx - 2, hy - 4],
      [hx - 5, hy - 9],
      [hx - 10, hy - 11],
      [hx - 14, hy - 8],
      [hx - 13, hy - 4],
      [hx - 11, hy - 4],
    ],
    true,
  );
}

const WOUND = '#7a0a0a';
const WOUND_LIGHT = '#c81e14';
const BONE = '#efe4cc';

/** Carne viva com o osso aparecendo, onde o pedaço foi arrancado. */
function drawWound(canvas: PixelCanvas, [x, y]: Point, size: number): void {
  canvas.ellipse(x, y, size, size, WOUND);
  canvas.ellipse(x, y, size - 1.4, size - 1.4, WOUND_LIGHT);
  canvas.rect(x - 1, y - 1, 2, 2, BONE);
}

/** Um pedaço do corpo sozinho, com a ferida na emenda. */
export function drawHeroPart(part: HeroPart, pose: HeroPose): PixelCanvas {
  const canvas = new PixelCanvas(HERO_FRAME.width, HERO_FRAME.height, HERO_FRAME.originX, HERO_FRAME.originY);
  const { hip, chest, head, shoulders, hips } = jointsOf(pose);
  const limb = (near: boolean, arm: boolean): void => {
    const from = (arm ? shoulders : hips)[near ? 1 : 0]!;
    if (arm) drawArm(canvas, from, near ? pose.nearHand : pose.farHand, near);
    else drawLeg(canvas, from, near ? pose.nearFoot : pose.farFoot, near);
    drawWound(canvas, from, arm ? 3 : 3.5);
  };
  const painters: Record<HeroPart, () => void> = {
    torso() {
      drawCoat(canvas, pose, chest);
      drawTorso(canvas, pose, chest);
      drawCollar(canvas, chest);
      for (const shoulder of shoulders) drawWound(canvas, shoulder, 3);
      drawWound(canvas, [hip[0], hip[1] + 2], 4);
      drawWound(canvas, [chest[0], chest[1] - 3], 3.5);
    },
    head() {
      drawWound(canvas, [head[0], head[1] + 5], 3);
      drawHead(canvas, head, pose);
    },
    nearArm: () => limb(true, true),
    farArm: () => limb(false, true),
    nearLeg: () => limb(true, false),
    farLeg: () => limb(false, false),
  };
  painters[part]();
  canvas.outline(C.rim, C.rimShade);
  return canvas;
}

/** Pontos onde cabeça, braços e pernas se prendem. Em cada par, o de trás vem primeiro. */
function jointsOf({ hip, lean, nod }: HeroPose) {
  const [hx, hy] = hip;
  const chest: Point = [hx + lean, hy - 14 + lean * 0.25];
  return {
    hip,
    chest,
    head: [chest[0] + 1 + lean * 0.25, chest[1] - 6.5 + nod] as Point,
    shoulders: [
      [chest[0] + 5, chest[1] + 2],
      [chest[0] - 6, chest[1] + 3],
    ] as Point[],
    hips: [
      [hx + 2, hy + 1],
      [hx - 2, hy + 1],
    ] as Point[],
  };
}

/** Desenha um quadro do Paulinho. Guia visual: references/protagonista.jpg. */
export function drawHero(pose: HeroPose): PixelCanvas {
  const canvas = new PixelCanvas(HERO_FRAME.width, HERO_FRAME.height, HERO_FRAME.originX, HERO_FRAME.originY);
  const { chest, head, shoulders, hips } = jointsOf(pose);
  drawCoat(canvas, pose, chest);
  drawLeg(canvas, hips[0]!, pose.farFoot, false);
  drawArm(canvas, shoulders[0]!, pose.farHand, false);
  drawLeg(canvas, hips[1]!, pose.nearFoot, true);
  drawTorso(canvas, pose, chest);
  drawArm(canvas, shoulders[1]!, pose.nearHand, true);
  drawCollar(canvas, chest);
  drawHead(canvas, head, pose);
  canvas.outline(C.rim, C.rimShade);
  return canvas;
}
