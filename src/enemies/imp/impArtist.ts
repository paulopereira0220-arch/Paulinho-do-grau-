import { PixelCanvas, type Point } from '../../art/PixelCanvas';

export const IMP_FRAME = { width: 76, height: 64, originX: 38, originY: 54 } as const;

const C = {
  skin: '#4a4c52',
  skinLight: '#767982',
  skinDeep: '#2b2c31',
  belly: '#5d5f66',
  crack: '#c2521a',
  crackHot: '#ff9a3c',
  wing: '#35302f',
  wingEdge: '#5a4a42',
  horn: '#c8bda4',
  eye: '#fff4d0',
  mouth: '#1b1214',
  hot: '#ff7a1a',
  hotLight: '#ffe0a8',
  rim: '#c4e2ec',
  rimShade: '#4f6f7c',
};

interface ImpPose {
  hip: Point;
  lean: number;
  nearHand: Point;
  farHand: Point;
  nearFoot: Point;
  farFoot: Point;
  /** De -1 (asas embaixo) a 1 (asas em cima). */
  wing: number;
  /** Brasas acesas: vai atacar. */
  hot: boolean;
  /** Abertura da boca, de 0 a 1. */
  mouth: number;
  eyes: 'open' | 'shut' | 'wide';
  /** Fogo se juntando na boca ou no punho. */
  flame: 'mouth' | 'fist' | null;
}

const BASE: ImpPose = {
  hip: [-1, -9],
  lean: 4,
  nearHand: [-7, -6],
  farHand: [12, -8],
  nearFoot: [-5, 0],
  farFoot: [4, 0],
  wing: 0,
  hot: false,
  mouth: 0.2,
  eyes: 'open',
  flame: null,
};
const pose = (changes: Partial<ImpPose>): ImpPose => ({ ...BASE, ...changes });
const cycle = (count: number, make: (angle: number) => ImpPose): ImpPose[] =>
  Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2));

/** Desenhado olhando para a direita. */
export const IMP_POSES = {
  idle: cycle(6, (a) =>
    pose({
      hip: [-1, -9 + Math.sin(a) * 0.8],
      nearHand: [-7, -6 + Math.sin(a)],
      farHand: [12, -8 - Math.sin(a)],
      wing: Math.sin(a) * 0.3,
    }),
  ),
  walk: cycle(8, (a) =>
    pose({
      hip: [-1, -9 - Math.abs(Math.sin(a)) * 2],
      nearFoot: [-1 + Math.cos(a) * 6, Math.min(0, Math.sin(a) * 4)],
      farFoot: [Math.cos(a + Math.PI) * 6, Math.min(0, Math.sin(a + Math.PI) * 4)],
      nearHand: [-5 - Math.cos(a) * 6, -7],
      farHand: [10 + Math.cos(a) * 5, -9],
      wing: Math.sin(a * 2) * 0.3,
    }),
  ),
  fly: cycle(6, (a) =>
    pose({
      hip: [-2, -11 - Math.sin(a) * 1.5],
      lean: 6,
      nearFoot: [-8, -3],
      farFoot: [-3, -2],
      nearHand: [-4, -8],
      farHand: [13, -10 + Math.sin(a)],
      wing: Math.sin(a),
    }),
  ),
  punch: [
    pose({ hip: [-4, -9], lean: -1, nearHand: [-16, -17], farHand: [10, -16], hot: true, flame: 'fist', wing: 0.8 }),
    pose({
      hip: [3, -8],
      lean: 9,
      nearHand: [27, -15],
      farHand: [-2, -12],
      nearFoot: [-8, 0],
      farFoot: [8, 0],
      hot: true,
      mouth: 0.8,
      wing: -0.6,
    }),
    pose({
      hip: [2, -8],
      lean: 8,
      nearHand: [19, -6],
      farHand: [2, -7],
      nearFoot: [-8, 0],
      farFoot: [8, 0],
      mouth: 0.3,
    }),
  ],
  spit: [
    pose({
      hip: [-2, -9],
      lean: 0,
      nearHand: [-9, -12],
      farHand: [10, -14],
      hot: true,
      mouth: 1,
      flame: 'mouth',
      wing: 0.6,
    }),
    pose({ hip: [1, -9], lean: 8, nearHand: [-9, -9], farHand: [4, -6], hot: true, mouth: 1, wing: -0.5 }),
    pose({ hip: [0, -9], lean: 6, nearHand: [-6, -5], farHand: [10, -5], mouth: 0.5 }),
  ],
  dive: [
    pose({
      hip: [-3, -12],
      lean: 1,
      nearFoot: [-8, -5],
      farFoot: [-3, -4],
      nearHand: [-16, -24],
      farHand: [10, -22],
      hot: true,
      flame: 'fist',
      wing: 1,
      mouth: 0.4,
    }),
    pose({
      hip: [-5, -14],
      lean: 11,
      nearFoot: [-17, -14],
      farFoot: [-14, -10],
      nearHand: [20, -5],
      farHand: [6, -5],
      hot: true,
      wing: 0.9,
      mouth: 1,
    }),
    pose({
      hip: [-5, -14],
      lean: 11,
      nearFoot: [-17, -14],
      farFoot: [-14, -10],
      nearHand: [20, -5],
      farHand: [6, -5],
      wing: 0.9,
    }),
  ],
  laugh: cycle(4, (a) =>
    pose({
      hip: [-2, -9 - Math.abs(Math.sin(a)) * 2],
      lean: -2,
      nearHand: [2, -12],
      farHand: [14, -14 + Math.sin(a) * 3],
      mouth: 1,
      eyes: 'shut',
      wing: Math.sin(a) * 0.6,
    }),
  ),
  scared: cycle(2, (a) =>
    pose({
      hip: [-3, -9],
      lean: -4,
      nearHand: [-2 + Math.cos(a), -22],
      farHand: [9 - Math.cos(a), -24],
      eyes: 'wide',
      mouth: 0.8,
      wing: 0.7,
    }),
  ),
  hurt: [
    pose({
      hip: [-3, -10],
      lean: -7,
      nearHand: [-12, -20],
      farHand: [10, -21],
      nearFoot: [-2, -1],
      farFoot: [7, -3],
      eyes: 'shut',
      mouth: 1,
      wing: 0.6,
    }),
  ],
  stunned: cycle(4, (a) =>
    pose({
      hip: [-1, -7],
      lean: 2 + Math.cos(a) * 3,
      nearHand: [-9, -2],
      farHand: [10, -2],
      eyes: 'shut',
      mouth: 0.6,
      wing: -0.9,
    }),
  ),
  broken: cycle(2, (a) =>
    pose({
      hip: [-2, -6],
      lean: 7,
      nearHand: [-4, -1],
      farHand: [12, -1 + Math.cos(a) * 0.5],
      nearFoot: [-9, 0],
      farFoot: [5, 0],
      eyes: 'shut',
      mouth: 0.4,
      wing: -1,
    }),
  ),
} satisfies Record<string, ImpPose[]>;

function drawWing(canvas: PixelCanvas, root: Point, beat: number, near: boolean): void {
  const tip: Point = [root[0] - 15, root[1] - 4 - beat * 13];
  const color = near ? C.wing : C.skinDeep;
  // Borda rasgada, como papel queimado.
  canvas.polygon(
    [
      root,
      tip,
      [tip[0] + 2, tip[1] + 6],
      [tip[0] + 5, tip[1] + 5 + beat * 2],
      [tip[0] + 7, tip[1] + 10],
      [root[0] - 3, root[1] + 6],
    ],
    color,
  );
  canvas.stroke(root, tip, 2, 1, C.wingEdge);
  canvas.set(tip[0] + 2, tip[1] + 6, C.crack);
  canvas.set(tip[0] + 7, tip[1] + 9, C.crack);
}

function drawLimb(canvas: PixelCanvas, from: Point, to: Point, near: boolean, fist: number): void {
  const color = near ? C.skin : C.skinDeep;
  const bend: Point = [(from[0] + to[0]) / 2 - 2, (from[1] + to[1]) / 2 + 2];
  canvas.path([from, bend, to], 4, 3, color);
  // Punhos grandes demais para o corpo.
  if (fist) canvas.ellipse(to[0], to[1], fist, fist, color);
  if (fist && near) canvas.ellipse(to[0] - 1, to[1] - 1, 1.5, 1.5, C.skinLight);
}

function drawFlame(canvas: PixelCanvas, [x, y]: Point, size: number): void {
  canvas.ellipse(x, y, size, size, C.hot);
  canvas.stroke([x, y], [x - 2, y - size * 1.8], size, 1, C.hot);
  canvas.ellipse(x, y, size * 0.5, size * 0.5, C.hotLight);
}

export function drawImp(pose: ImpPose): PixelCanvas {
  const canvas = new PixelCanvas(IMP_FRAME.width, IMP_FRAME.height, IMP_FRAME.originX, IMP_FRAME.originY);
  const [hx, hy] = pose.hip;
  const chest: Point = [hx + pose.lean * 0.7, hy - 8];
  const head: Point = [chest[0] + 3 + pose.lean * 0.3, chest[1] - 7];
  const crack = pose.hot ? C.crackHot : C.crack;
  drawWing(canvas, [chest[0] - 2, chest[1]], pose.wing, false);
  drawLimb(canvas, [chest[0] + 4, chest[1] + 1], pose.farHand, false, 3.4);
  drawLimb(canvas, [hx + 2, hy + 1], [pose.farFoot[0], pose.farFoot[1] - 1], false, 0);
  canvas.stroke([pose.farFoot[0], pose.farFoot[1] - 1], [pose.farFoot[0] + 4, pose.farFoot[1] - 1], 2, 2, C.skinDeep);
  // Barrigudo e encurvado.
  canvas.ellipse(hx + 1, hy - 2, 7, 6.5, C.skin);
  canvas.ellipse(chest[0], chest[1] + 1, 6, 6, C.skin);
  canvas.ellipse(hx + 3, hy - 2, 4, 4.5, C.belly);
  canvas.path(
    [
      [hx - 3, hy - 7],
      [hx, hy - 4],
      [hx - 2, hy - 1],
      [hx + 1, hy + 2],
    ],
    1,
    1,
    crack,
  );
  canvas.path(
    [
      [hx + 5, hy - 5],
      [hx + 3, hy - 3],
      [hx + 5, hy],
    ],
    1,
    1,
    crack,
  );
  drawLimb(canvas, [hx - 2, hy + 1], [pose.nearFoot[0], pose.nearFoot[1] - 1], true, 0);
  canvas.stroke([pose.nearFoot[0], pose.nearFoot[1] - 1], [pose.nearFoot[0] + 4, pose.nearFoot[1] - 1], 2, 2, C.skin);
  // Cabeça redonda, orelhas, um chifre inteiro e o outro quebrado.
  canvas.ellipse(head[0], head[1], 6.5, 6, C.skin);
  canvas.ellipse(head[0] - 1, head[1] - 3, 3.5, 2, C.skinLight);
  canvas.polygon(
    [
      [head[0] - 4, head[1] - 1],
      [head[0] - 12, head[1] - 4],
      [head[0] - 4, head[1] + 3],
    ],
    C.skin,
  );
  canvas.path(
    [
      [head[0] - 2, head[1] - 5],
      [head[0] - 4, head[1] - 9],
      [head[0] - 1, head[1] - 12],
    ],
    3,
    1,
    C.horn,
  );
  canvas.stroke([head[0] + 3, head[1] - 5], [head[0] + 4, head[1] - 7], 3, 3, C.horn);
  canvas.stroke([head[0] - 5, head[1] + 1], [head[0] - 3, head[1] + 4], 1, 1, crack);
  const open = pose.mouth * 4;
  canvas.rect(head[0], head[1] + 2, 7, Math.max(1, open), C.mouth);
  if (open > 1) for (const x of [1, 3, 5]) canvas.set(head[0] + x, head[1] + 2, C.horn);
  for (const x of [0, 4]) {
    if (pose.eyes === 'shut') canvas.rect(head[0] + x, head[1] - 1, 2, 1, C.mouth);
    else {
      canvas.rect(head[0] + x, head[1] - 2, pose.eyes === 'wide' ? 3 : 2, pose.eyes === 'wide' ? 4 : 3, C.eye);
      canvas.set(head[0] + x + 1, head[1] - 1, C.mouth);
    }
  }
  drawWing(canvas, [chest[0] - 4, chest[1] + 1], pose.wing * 0.9, true);
  drawLimb(canvas, [chest[0] - 3, chest[1] + 2], pose.nearHand, true, 4);
  if (pose.flame === 'fist') drawFlame(canvas, pose.nearHand, 5);
  if (pose.flame === 'mouth') drawFlame(canvas, [head[0] + 8, head[1] + 4], 5);
  canvas.outline(C.rim, C.rimShade);
  return canvas;
}
