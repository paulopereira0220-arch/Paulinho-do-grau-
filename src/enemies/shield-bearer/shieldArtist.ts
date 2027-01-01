import { PixelCanvas, type Point } from '../../art/PixelCanvas';

export const SHIELD_FRAME = { width: 128, height: 80, originX: 64, originY: 74 } as const;

const C = {
  robe: '#3b3f4d',
  robeLight: '#5b6174',
  robeDeep: '#23252f',
  bone: '#cfc7ae',
  boneDeep: '#8c8570',
  iron: '#56626d',
  ironLight: '#9fb0bb',
  ironDeep: '#333c45',
  cross: '#b89a4e',
  wood: '#4f3d2c',
  eye: '#7fe0c0',
  hot: '#ff7a1a',
  hotLight: '#ffe0a8',
  rim: '#c4e2ec',
  rimShade: '#4f6f7c',
};

interface ShieldPose {
  hip: number;
  lean: number;
  nearFoot: Point;
  farFoot: Point;
  /** Centro do escudo e inclinação. */
  shield: Point;
  tilt: number;
  /** Mão e ponta da lança. */
  hand: Point;
  tip: Point;
  hot: boolean;
  eye: boolean;
}

const BASE: ShieldPose = {
  hip: -19,
  lean: 2,
  nearFoot: [-7, 0],
  farFoot: [5, 0],
  shield: [13, -21],
  tilt: 0,
  hand: [-7, -26],
  tip: [-1, -60],
  hot: false,
  eye: true,
};
const pose = (changes: Partial<ShieldPose>): ShieldPose => ({ ...BASE, ...changes });
const cycle = (count: number, make: (angle: number) => ShieldPose): ShieldPose[] =>
  Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2));

export const SHIELD_POSES = {
  idle: cycle(4, (a) => pose({ hip: -19 + Math.sin(a) * 0.7, shield: [13, -21 + Math.sin(a) * 0.7] })),
  walk: cycle(6, (a) =>
    pose({
      hip: -19 - Math.abs(Math.sin(a)) * 1.5,
      nearFoot: [-2 + Math.cos(a) * 7, Math.min(0, Math.sin(a) * 3)],
      farFoot: [Math.cos(a + Math.PI) * 7, Math.min(0, Math.sin(a + Math.PI) * 3)],
      shield: [13, -21 - Math.abs(Math.sin(a))],
    }),
  ),
  turn: [pose({ lean: -2, shield: [9, -19], tilt: -3, hand: [-9, -25], tip: [-10, -58] })],
  thrust: [
    pose({ hip: -18, lean: -3, shield: [11, -19], hand: [-16, -33], tip: [22, -40], hot: true }),
    pose({
      hip: -17,
      lean: 8,
      nearFoot: [-12, 0],
      farFoot: [11, 0],
      shield: [15, -18],
      hand: [14, -31],
      tip: [52, -26],
    }),
    pose({
      hip: -17,
      lean: 6,
      nearFoot: [-11, 0],
      farFoot: [10, 0],
      shield: [13, -18],
      hand: [8, -28],
      tip: [42, -14],
    }),
  ],
  hurt: [pose({ hip: -19, lean: -6, shield: [10, -26], tilt: 6, hand: [-15, -30], tip: [-34, -52], eye: false })],
  stunned: cycle(4, (a) =>
    pose({
      hip: -17,
      lean: -3 + Math.cos(a) * 2,
      shield: [-16, -14],
      tilt: -8,
      hand: [12, -18],
      tip: [34, -4],
      eye: false,
    }),
  ),
  broken: cycle(2, (a) =>
    pose({
      hip: -11,
      lean: 6,
      nearFoot: [-11, 0],
      farFoot: [7, 0],
      shield: [21, -7 + Math.cos(a) * 0.5],
      tilt: 16,
      hand: [-4, -6],
      tip: [-34, -3],
      eye: false,
    }),
  ),
} satisfies Record<string, ShieldPose[]>;

function drawSpear(canvas: PixelCanvas, { hand, tip, hot }: ShieldPose): void {
  const dx = tip[0] - hand[0];
  const dy = tip[1] - hand[1];
  const length = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / length, dy / length];
  canvas.stroke([hand[0] - ux * 14, hand[1] - uy * 14], tip, 2, 2, C.wood);
  const blade = hot ? C.hot : C.ironLight;
  canvas.polygon(
    [
      [tip[0] + ux * 9, tip[1] + uy * 9],
      [tip[0] - uy * 4, tip[1] + ux * 4],
      [tip[0] - ux * 3, tip[1] - uy * 3],
      [tip[0] + uy * 4, tip[1] - ux * 4],
    ],
    blade,
  );
  if (hot) canvas.ellipse(tip[0] + ux * 2, tip[1] + uy * 2, 6, 6, C.hot);
  canvas.stroke(tip, [tip[0] + ux * 6, tip[1] + uy * 6], hot ? 4 : 1, 1, hot ? C.hotLight : C.iron);
}

function drawTowerShield(canvas: PixelCanvas, [x, y]: Point, tilt: number): void {
  const top = tilt * 0.5;
  const points: Point[] = [
    [x - 6 + top, y - 19],
    [x + 1 + top, y - 21],
    [x + 7 + top, y - 18],
    [x + 7 - top, y + 11],
    [x - top, y + 20],
    [x - 6 - top, y + 12],
  ];
  canvas.polygon(points, C.ironDeep);
  canvas.polygon(
    points.map(([px, py]): Point => [x + (px - x) * 0.76, y + (py - y) * 0.88]),
    C.iron,
  );
  canvas.stroke([x - 4 + top, y - 17], [x - 4 - top, y + 11], 1, 1, C.ironLight);
  canvas.stroke([x + 1 + top * 0.7, y - 14], [x + 1 - top * 0.7, y + 13], 2, 2, C.cross);
  canvas.stroke([x - 3 + top * 0.3, y - 6], [x + 5 + top * 0.3, y - 6], 2, 2, C.cross);
}

export function drawShieldBearer(pose: ShieldPose): PixelCanvas {
  const canvas = new PixelCanvas(SHIELD_FRAME.width, SHIELD_FRAME.height, SHIELD_FRAME.originX, SHIELD_FRAME.originY);
  const { hip, lean } = pose;
  const chest: Point = [lean, hip - 14];
  const head: Point = [lean * 1.4 + 2, hip - 22];
  for (const [foot, color] of [
    [pose.farFoot, C.boneDeep],
    [pose.nearFoot, C.bone],
  ] as const) {
    canvas.stroke([0, hip + 4], [foot[0], foot[1] - 2], 3, 3, color);
    canvas.stroke([foot[0] - 1, foot[1] - 1], [foot[0] + 5, foot[1] - 1], 2, 2, C.ironDeep);
  }
  // Hábito de monge rasgado por cima de uma armadura velha.
  canvas.polygon(
    [
      [chest[0] - 8, chest[1]],
      [chest[0] + 7, chest[1]],
      [8, hip + 6],
      [5, hip + 12],
      [3, hip + 7],
      [0, hip + 14],
      [-3, hip + 8],
      [-7, hip + 15],
      [-10, hip + 6],
    ],
    C.robe,
  );
  canvas.stroke([chest[0] - 6, chest[1] + 3], [-7, hip + 10], 2, 1, C.robeLight);
  canvas.stroke([chest[0] + 1, chest[1] + 6], [0, hip + 10], 1, 1, C.robeDeep);
  canvas.stroke([-8, hip], [7, hip], 2, 2, C.wood);
  canvas.ellipse(chest[0] - 5, chest[1] + 1, 5, 4, C.iron);
  canvas.stroke([chest[0] - 8, chest[1] - 1], [chest[0] - 3, chest[1] - 2], 1, 1, C.ironLight);
  // Capuz com uma caveira dentro.
  canvas.ellipse(head[0], head[1], 7, 8, C.robe);
  canvas.polygon(
    [
      [head[0] - 6, head[1] - 4],
      [head[0] - 11, head[1] - 7],
      [head[0] - 5, head[1] + 4],
    ],
    C.robe,
  );
  canvas.ellipse(head[0] + 2, head[1] + 1, 4.5, 5.5, C.robeDeep);
  canvas.ellipse(head[0] + 3, head[1], 3.4, 3.8, C.bone);
  canvas.rect(head[0] + 2, head[1] + 3, 4, 2, C.boneDeep);
  for (const x of [1, 4]) canvas.rect(head[0] + x, head[1] - 1, 2, 2, pose.eye ? C.eye : C.robeDeep);
  canvas.stroke([head[0] - 4, head[1] - 6], [head[0] + 3, head[1] - 8], 1, 1, C.robeLight);
  const shieldFirst = pose.tip[0] > 20 && pose.hand[1] < -22;
  if (shieldFirst) drawTowerShield(canvas, pose.shield, pose.tilt);
  drawSpear(canvas, pose);
  canvas.path(
    [[chest[0] - 4, chest[1] + 2], [(chest[0] + pose.hand[0]) / 2 - 2, (chest[1] + pose.hand[1]) / 2 + 4], pose.hand],
    5,
    3,
    C.robeLight,
  );
  canvas.ellipse(pose.hand[0], pose.hand[1], 2, 2, C.bone);
  if (!shieldFirst) drawTowerShield(canvas, pose.shield, pose.tilt);
  canvas.outline(C.rim, C.rimShade);
  return canvas;
}
