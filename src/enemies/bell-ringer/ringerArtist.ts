import { PixelCanvas, type Point } from '../../art/PixelCanvas';

export const RINGER_FRAME = { width: 190, height: 128, originX: 95, originY: 120 } as const;

const C = {
  skin: '#7b8478',
  skinLight: '#a9b3a0',
  skinDeep: '#4c544c',
  robe: '#3a2f38',
  robeLight: '#5c4a55',
  robeDeep: '#221a21',
  bell: '#8a6d35',
  bellLight: '#d6b766',
  bellDeep: '#553f1c',
  wood: '#4f3d2c',
  chain: '#7c8790',
  eye: '#fff2b0',
  hot: '#ff7a1a',
  hotLight: '#ffe0a8',
  rim: '#c4e2ec',
  rimShade: '#4f6f7c',
};

interface RingerPose {
  hip: Point;
  lean: number;
  nearFoot: Point;
  farFoot: Point;
  nearHand: Point;
  farHand: Point;
  /** Centro do sino que serve de martelo. */
  bell: Point;
  hot: boolean;
  eye: boolean;
}

const BASE: RingerPose = {
  hip: [-4, -25],
  lean: 11,
  nearFoot: [-15, 0],
  farFoot: [9, 0],
  nearHand: [14, -20],
  farHand: [22, -24],
  bell: [37, -11],
  hot: false,
  eye: true,
};
const pose = (changes: Partial<RingerPose>): RingerPose => ({ ...BASE, ...changes });
const cycle = (count: number, make: (angle: number) => RingerPose): RingerPose[] =>
  Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2));

export const RINGER_POSES = {
  idle: cycle(6, (a) =>
    pose({ hip: [-4, -25 + Math.sin(a) * 1.2], nearHand: [14, -20 + Math.sin(a)], farHand: [22, -24 + Math.sin(a)] }),
  ),
  walk: cycle(8, (a) =>
    pose({
      hip: [-4, -25 - Math.abs(Math.sin(a)) * 2.5],
      nearFoot: [-4 + Math.cos(a) * 12, Math.min(0, Math.sin(a) * 5)],
      farFoot: [-1 + Math.cos(a + Math.PI) * 12, Math.min(0, Math.sin(a + Math.PI) * 5)],
      nearHand: [13 + Math.cos(a), -20],
      bell: [36 + Math.cos(a * 2), -11],
    }),
  ),
  hammer: [
    pose({ hip: [-8, -26], lean: -2, nearHand: [-12, -66], farHand: [0, -70], bell: [-26, -88], hot: true }),
    pose({
      hip: [2, -21],
      lean: 20,
      nearFoot: [-20, 0],
      farFoot: [18, 0],
      nearHand: [32, -22],
      farHand: [37, -28],
      bell: [52, -10],
    }),
    pose({
      hip: [1, -21],
      lean: 18,
      nearFoot: [-19, 0],
      farFoot: [17, 0],
      nearHand: [30, -19],
      farHand: [35, -24],
      bell: [51, -9],
    }),
  ],
  quake: [
    pose({ hip: [-2, -28], lean: 4, nearHand: [-2, -74], farHand: [9, -76], bell: [5, -98], hot: true }),
    pose({
      hip: [0, -17],
      lean: 18,
      nearFoot: [-22, 0],
      farFoot: [16, 0],
      nearHand: [22, -16],
      farHand: [30, -17],
      bell: [34, -9],
    }),
    pose({
      hip: [0, -18],
      lean: 17,
      nearFoot: [-21, 0],
      farFoot: [15, 0],
      nearHand: [21, -16],
      farHand: [29, -18],
      bell: [34, -9],
    }),
  ],
  chargeReady: cycle(2, (a) =>
    pose({
      hip: [-11, -21],
      lean: 15,
      nearFoot: [-26, 0],
      farFoot: [2, 0],
      nearHand: [9, -22 + Math.cos(a)],
      farHand: [15, -27],
      bell: [25, -25 + Math.cos(a)],
      hot: true,
    }),
  ),
  charge: cycle(6, (a) =>
    pose({
      hip: [-6, -23 - Math.abs(Math.sin(a)) * 3],
      lean: 21,
      nearFoot: [-8 + Math.cos(a) * 17, Math.min(0, Math.sin(a) * 8)],
      farFoot: [-6 + Math.cos(a + Math.PI) * 17, Math.min(0, Math.sin(a + Math.PI) * 8)],
      nearHand: [25, -24],
      farHand: [30, -30],
      bell: [42, -27],
      hot: true,
    }),
  ),
  stunned: cycle(4, (a) =>
    pose({
      hip: [-5, -22],
      lean: 3 + Math.cos(a) * 4,
      nearHand: [-16, -12],
      farHand: [17, -10],
      bell: [33, -10],
      eye: false,
    }),
  ),
  broken: cycle(2, (a) =>
    pose({
      hip: [-6, -13],
      lean: 18,
      nearFoot: [-24, 0],
      farFoot: [8, 0],
      nearHand: [8, -3],
      farHand: [26, -3 + Math.cos(a) * 0.5],
      bell: [45, -10],
      eye: false,
    }),
  ),
} satisfies Record<string, RingerPose[]>;

function drawBellHammer(canvas: PixelCanvas, { bell, nearHand, farHand, hot }: RingerPose): void {
  const dx = bell[0] - nearHand[0];
  const dy = bell[1] - nearHand[1];
  const length = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / length, dy / length];
  canvas.stroke([nearHand[0] - ux * 12, nearHand[1] - uy * 12], bell, 4, 4, C.wood);
  canvas.stroke(nearHand, farHand, 2, 2, C.wood);
  // O sino fica atravessado na ponta do cabo, com a boca para baixo no golpe.
  const mouth = (side: number, along: number): Point => [
    bell[0] + ux * along - uy * side,
    bell[1] + uy * along + ux * side,
  ];
  const base = hot ? C.hot : C.bell;
  canvas.polygon(
    [mouth(-6, -9), mouth(6, -9), mouth(8, 2), mouth(12, 8), mouth(-12, 8), mouth(-8, 2)],
    hot ? C.hot : C.bellDeep,
  );
  canvas.polygon([mouth(-5, -8), mouth(3, -8), mouth(5, 2), mouth(8, 6), mouth(-10, 6), mouth(-7, 2)], base);
  canvas.stroke(mouth(-4, -7), mouth(-7, 4), 2, 2, hot ? C.hotLight : C.bellLight);
  canvas.stroke(mouth(-11, 8), mouth(11, 8), 2, 2, hot ? C.hotLight : C.bellLight);
  canvas.stroke(mouth(-6, -2), mouth(6, -2), 1, 1, C.bellDeep);
}

export function drawBellRinger(pose: RingerPose): PixelCanvas {
  const canvas = new PixelCanvas(RINGER_FRAME.width, RINGER_FRAME.height, RINGER_FRAME.originX, RINGER_FRAME.originY);
  const [hx, hy] = pose.hip;
  const chest: Point = [hx + pose.lean, hy - 20];
  const hump: Point = [hx + pose.lean * 0.35 - 5, hy - 22];
  const head: Point = [chest[0] + 10 + pose.lean * 0.2, chest[1] - 2];
  const limb = (from: Point, to: Point, near: boolean, width: number, bend: number) => {
    const middle: Point = [(from[0] + to[0]) / 2 - bend, (from[1] + to[1]) / 2 + bend * 0.6];
    canvas.path([from, middle, to], width, width * 0.72, near ? C.skin : C.skinDeep);
    if (near) canvas.stroke([from[0] - 1, from[1] - 1], [middle[0] - 1, middle[1] - 1], 2, 1, C.skinLight);
  };
  limb([hx + 5, hy], [pose.farFoot[0], pose.farFoot[1] - 3], false, 11, -3);
  canvas.stroke(
    [pose.farFoot[0] - 2, pose.farFoot[1] - 2],
    [pose.farFoot[0] + 8, pose.farFoot[1] - 2],
    4,
    4,
    C.skinDeep,
  );
  limb([chest[0] + 6, chest[1] + 4], pose.farHand, false, 9, 5);
  limb([hx - 4, hy], [pose.nearFoot[0], pose.nearFoot[1] - 3], true, 12, -3);
  canvas.stroke(
    [pose.nearFoot[0] - 2, pose.nearFoot[1] - 2],
    [pose.nearFoot[0] + 9, pose.nearFoot[1] - 2],
    4,
    4,
    C.skin,
  );
  // Corcunda enorme dentro de um hábito rasgado.
  canvas.ellipse(hump[0], hump[1], 19, 17, C.robe);
  canvas.ellipse(chest[0], chest[1] + 5, 15, 14, C.robe);
  canvas.polygon(
    [
      [hx - 18, hy - 14],
      [hx + 14, hy - 12],
      [hx + 13, hy + 6],
      [hx + 9, hy + 2],
      [hx + 6, hy + 12],
      [hx + 1, hy + 4],
      [hx - 4, hy + 14],
      [hx - 8, hy + 5],
      [hx - 14, hy + 13],
      [hx - 17, hy],
    ],
    C.robe,
  );
  canvas.ellipse(hump[0] - 5, hump[1] - 8, 9, 5, C.robeLight);
  canvas.stroke([hx - 12, hy - 10], [hx - 13, hy + 9], 2, 1, C.robeDeep);
  canvas.stroke([hx + 2, hy - 10], [hx + 5, hy + 8], 2, 1, C.robeDeep);
  // Correntes cruzadas no peito.
  for (let t = 0; t <= 1; t += 0.11) canvas.rect(hump[0] - 10 + t * 30, hump[1] - 8 + t * 24, 2, 2, C.chain);
  // Cabeça baixa, calva, com a venda do sino no olho esquerdo.
  canvas.ellipse(head[0], head[1], 8, 8, C.skin);
  canvas.ellipse(head[0] - 1, head[1] - 4, 5, 3, C.skinLight);
  canvas.stroke([head[0] - 7, head[1] - 5], [head[0] + 7, head[1] - 1], 2, 2, C.robeDeep);
  canvas.rect(head[0] + 3, head[1], 3, 2, pose.eye ? C.eye : C.skinDeep);
  canvas.ellipse(head[0] + 4, head[1] + 5, 4, 2, C.robeDeep);
  for (const x of [1, 4, 6]) canvas.set(head[0] + x, head[1] + 4, C.skinLight);
  drawBellHammer(canvas, pose);
  limb([chest[0] - 6, chest[1] + 4], pose.nearHand, true, 11, 7);
  canvas.ellipse(pose.nearHand[0], pose.nearHand[1], 5, 5, C.skin);
  canvas.ellipse(pose.farHand[0], pose.farHand[1], 4, 4, C.skinDeep);
  canvas.outline(C.rim, C.rimShade);
  return canvas;
}
