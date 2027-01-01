import { PixelCanvas, type Point } from '../../art/PixelCanvas';

/** Tamanho de cada quadro e posição do chão dentro dele. */
export const DUMMY_FRAME = { width: 88, height: 72, originX: 44, originY: 68 } as const;

const C = {
  wood: '#5a4632',
  woodLight: '#86694a',
  woodDeep: '#35281c',
  sack: '#9a8a68',
  sackLight: '#bfae86',
  sackDeep: '#6a5d44',
  iron: '#4a5560',
  ironLight: '#8fa0ac',
  rope: '#3c2f22',
  danger: '#ff7a1a',
  dangerLight: '#ffd0a0',
  rim: '#c4e2ec',
  rimShade: '#4f6f7c',
};

interface DummyPose {
  lean: number;
  /** Ponta do braço com a maça; null = boneco sem arma. */
  mace: Point | null;
  glow: boolean;
  slump: number;
}

const still: DummyPose = { lean: 0, mace: null, glow: false, slump: 0 };
const armed: DummyPose = { ...still, mace: [13, -22] };

/** Desenhado olhando para a direita. */
export const DUMMY_POSES = {
  'still-idle': still,
  'still-stunned': { ...still, lean: -4, slump: 2 },
  'still-broken': { ...still, lean: 7, slump: 8 },
  'armed-idle': armed,
  'armed-windup': { ...armed, lean: -4, mace: [-14, -54], glow: true },
  'armed-active': { ...armed, lean: 7, mace: [38, -24] },
  'armed-recovery': { ...armed, lean: 5, mace: [30, -6] },
  'armed-stunned': { ...armed, lean: -8, mace: [-18, -14], slump: 2 },
  'armed-broken': { ...armed, lean: 7, mace: [18, -4], slump: 8 },
} satisfies Record<string, DummyPose>;

export type DummyFrame = keyof typeof DUMMY_POSES | 'fallen';

function drawSack(canvas: PixelCanvas, { lean, slump }: DummyPose): Point {
  const chest: Point = [lean * 0.7, -28 + slump];
  const head: Point = [lean * 1.2 + (slump > 4 ? 3 : 0), -43 + slump * 1.5];
  canvas.stroke([0, 0], [lean * 0.5, -36 + slump], 5, 4, C.wood);
  canvas.stroke([-1, 0], [lean * 0.5 - 1, -30 + slump], 1, 1, C.woodLight);
  for (const side of [-1, 1]) canvas.stroke([0, -6], [side * 9, 0], 3, 3, C.woodDeep);
  canvas.ellipse(chest[0], chest[1], 9, 11, C.sackDeep);
  canvas.ellipse(chest[0] - 1, chest[1] - 1, 8, 10, C.sack);
  canvas.ellipse(chest[0] - 3, chest[1] - 4, 3, 4, C.sackLight);
  for (const y of [-4, 5]) canvas.stroke([chest[0] - 8, chest[1] + y], [chest[0] + 8, chest[1] + y + 1], 2, 2, C.rope);
  // Alvo riscado no peito.
  canvas.stroke([chest[0] - 2, chest[1] - 1], [chest[0] + 4, chest[1] + 4], 1, 1, '#7d1f1a');
  canvas.stroke([chest[0] + 4, chest[1] - 1], [chest[0] - 2, chest[1] + 4], 1, 1, '#7d1f1a');
  canvas.ellipse(head[0], head[1], 6, 6, C.sack);
  canvas.ellipse(head[0] - 2, head[1] - 2, 2, 2, C.sackLight);
  canvas.stroke([head[0] - 4, head[1] + 5], [head[0] + 4, head[1] + 5], 2, 2, C.rope);
  // Dois botões no lugar dos olhos e uma boca costurada.
  canvas.rect(head[0], head[1] - 2, 2, 2, C.woodDeep);
  canvas.rect(head[0] + 4, head[1] - 2, 1, 2, C.woodDeep);
  for (let i = 0; i < 3; i++) canvas.rect(head[0] + i * 2, head[1] + 2, 1, 1, C.woodDeep);
  return chest;
}

function drawMace(canvas: PixelCanvas, chest: Point, tip: Point, glow: boolean): void {
  const shoulder: Point = [chest[0] + 2, chest[1] - 5];
  canvas.stroke(shoulder, tip, 4, 3, C.wood);
  canvas.stroke([shoulder[0], shoulder[1] - 1], [tip[0], tip[1] - 1], 1, 1, C.woodLight);
  for (const [dx, dy] of [
    [0, -7],
    [0, 7],
    [-7, 0],
    [7, 0],
    [5, 5],
    [-5, -5],
    [5, -5],
    [-5, 5],
  ] as const) {
    // No aviso a maça cresce e fica laranja, para dar para ver em tela pequena.
    const reach = glow ? 1.45 : 1;
    canvas.stroke(tip, [tip[0] + dx * reach, tip[1] + dy * reach], glow ? 3 : 2, 1, glow ? C.danger : C.ironLight);
  }
  canvas.ellipse(tip[0], tip[1], glow ? 7 : 4, glow ? 7 : 4, glow ? C.danger : C.iron);
  canvas.ellipse(tip[0] - 1, tip[1] - 1, glow ? 4 : 2, glow ? 4 : 2, glow ? C.dangerLight : C.ironLight);
}

export function drawDummy(frame: DummyFrame): PixelCanvas {
  const canvas = new PixelCanvas(DUMMY_FRAME.width, DUMMY_FRAME.height, DUMMY_FRAME.originX, DUMMY_FRAME.originY);
  if (frame === 'fallen') {
    // Um monte de palha e madeira no chão.
    canvas.stroke([-16, -2], [14, -5], 4, 3, C.wood);
    canvas.ellipse(-2, -4, 12, 5, C.sackDeep);
    canvas.ellipse(-4, -5, 9, 4, C.sack);
    canvas.ellipse(14, -5, 5, 5, C.sack);
    canvas.stroke([-10, -6], [6, -3], 2, 2, C.rope);
  } else {
    const pose: DummyPose = DUMMY_POSES[frame];
    const chest = drawSack(canvas, pose);
    if (pose.mace) drawMace(canvas, chest, pose.mace, pose.glow);
  }
  canvas.outline(C.rim, C.rimShade);
  return canvas;
}
