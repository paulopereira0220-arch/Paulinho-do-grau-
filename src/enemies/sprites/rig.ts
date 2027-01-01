import { PixelCanvas } from '../../art/PixelCanvas';

/** Caixa de uma perna dentro do desenho: colunas de x0 a x1, da linha `top` até o pé. */
export interface Leg {
  x0: number;
  x1: number;
  top: number;
}

export interface SpriteRig {
  width: number;
  height: number;
  /** Coluna que fica em cima do ponto do inimigo no chão. */
  centerX: number;
  legs: readonly [back: Leg, front: Leg];
  /** De onde sai o brilho de aviso: ponta da arma e boca. */
  weapon: readonly [x: number, y: number];
  mouth: readonly [x: number, y: number];
  /** Caixas da cabeça e do que ele segura, para o agarrão. Sem isto, ninguém o agarra. */
  head?: Box;
  held?: Box;
}

/** Colunas de x0 a x1 e linhas de y0 a y1, com as pontas. */
export type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/**
 * Uma pose só move partes inteiras do desenho original. Nenhum pixel é pintado nem muda de cor.
 * Positivo é para a frente e para baixo.
 */
export interface Pose {
  /** Quanto o alto do corpo avança; embaixo fica parado. */
  lean?: number;
  /** Quanto o tronco abaixa sobre as pernas. */
  drop?: number;
  shift?: number;
  lift?: number;
  back?: readonly [dx: number, dy: number];
  front?: readonly [dx: number, dy: number];
}

const MARGIN = 26;
const HEADROOM = 14;

export const frameOf = ({ width, height, centerX }: SpriteRig) => ({
  width: width + MARGIN * 2,
  height: height + HEADROOM * 2,
  originX: centerX + MARGIN,
  originY: height + HEADROOM,
});

export const inLeg = ({ x0, x1, top }: Leg, x: number, y: number): boolean => x >= x0 && x <= x1 && y >= top;

/** Inclinação de uma linha do tronco. */
const leanAt = (rig: SpriteRig, lean: number, y: number): number => {
  const hip = Math.min(rig.legs[0].top, rig.legs[1].top);
  return Math.round(lean * Math.max(0, 1 - y / hip));
};

export function drawPose(source: PixelCanvas, rig: SpriteRig, pose: Pose): PixelCanvas {
  const { lean = 0, drop = 0, shift = 0, lift = 0, back = [0, 0], front = [0, 0] } = pose;
  const frame = frameOf(rig);
  const canvas = new PixelCanvas(frame.width, frame.height);
  const put = (x: number, y: number, dx: number, dy: number) => {
    const value = source.data[y * source.width + x]!;
    const px = x + dx + MARGIN;
    const py = y + dy + HEADROOM;
    if (value && px >= 0 && py >= 0 && px < frame.width && py < frame.height)
      canvas.data[py * frame.width + px] = value;
  };
  // Primeiro as pernas, depois o tronco por cima: assim nenhuma emenda fica aberta.
  for (const [leg, [dx, dy]] of [
    [rig.legs[0], back],
    [rig.legs[1], front],
  ] as const) {
    for (let y = leg.top; y < rig.height; y++) {
      // A coxa acompanha o tronco e o pé vai para o seu lugar: a perna nunca se solta.
      const t = Math.min(1, (y - leg.top) / Math.max(1, rig.height - leg.top - 3));
      const offset = Math.round(shift + (dx - shift) * t);
      for (let x = leg.x0; x <= leg.x1; x++) put(x, y, offset, Math.round(dy + lift));
    }
  }
  for (let y = 0; y < rig.height; y++) {
    const offset = Math.round(shift) + leanAt(rig, lean, y);
    for (let x = 0; x < rig.width; x++) {
      if (!inLeg(rig.legs[0], x, y) && !inLeg(rig.legs[1], x, y)) put(x, y, offset, Math.round(drop + lift));
    }
  }
  return canvas;
}

/** Onde foi parar um ponto do tronco, medido a partir dos pés. */
export function pointIn(rig: SpriteRig, pose: Pose, [x, y]: readonly [number, number]): { x: number; y: number } {
  return {
    x: x - rig.centerX + (pose.shift ?? 0) + leanAt(rig, pose.lean ?? 0, y),
    y: y - rig.height + (pose.drop ?? 0) + (pose.lift ?? 0),
  };
}
