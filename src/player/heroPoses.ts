import type { Point } from '../art/PixelCanvas';

/** Uma pose do Paulinho, olhando para a direita. (0, 0) é o chão entre os pés; y negativo é para cima. */
export interface HeroPose {
  hip: Point;
  /** Quanto os ombros avançam em relação ao quadril. */
  lean: number;
  nearFoot: Point;
  farFoot: Point;
  nearHand: Point;
  farHand: Point;
  /** Deslocamento da barra do casaco: x para o lado, y para cima (negativo) ou para baixo. */
  coat: Point;
  /** Abertura extra do casaco, para quando ele vira quase um par de asas. */
  spread: number;
  hair: number;
}

const BASE: HeroPose = {
  hip: [0, -24],
  lean: 1,
  nearFoot: [-7, 0],
  farFoot: [6, 0],
  nearHand: [-11, -22],
  farHand: [12, -31],
  coat: [0, 0],
  spread: 0,
  hair: 0,
};

const pose = (changes: Partial<HeroPose>): HeroPose => ({ ...BASE, ...changes });
const cycle = (count: number, make: (angle: number) => HeroPose): HeroPose[] =>
  Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2));

const idle = cycle(6, (a) => {
  const breath = Math.sin(a) > 0.3 ? 1 : 0;
  return pose({
    hip: [0, -24 + breath],
    nearHand: [-12, -23 + breath],
    farHand: [15, -36 + breath],
    coat: [Math.sin(a) * 1.6 - 1, 0],
    hair: Math.sin(a + 1) > 0 ? 0 : -1,
  });
});

const run = cycle(8, (a) => {
  const foot = (phase: number): Point => [1 + Math.cos(phase) * 12, Math.min(0, -Math.sin(phase) * 9)];
  return pose({
    hip: [0, -22 - Math.abs(Math.sin(a)) * 2],
    lean: 6,
    nearFoot: foot(-a),
    farFoot: foot(-a + Math.PI),
    nearHand: [-7 - Math.cos(a) * 7, -27 - Math.cos(a) * 2],
    farHand: [9 + Math.cos(a) * 5, -29 - Math.cos(a) * 3],
    coat: [-10 + Math.sin(a * 2) * 1.5, -3 + Math.cos(a * 2) * 2],
    hair: -3,
  });
});

/** Quadros de cada animação. Os nomes são os mesmos da lista em docs/ART_GUIDE.md. */
export const HERO_POSES = {
  idle,
  run,
  jump: [
    pose({
      hip: [0, -25],
      lean: 2,
      nearFoot: [-7, -2],
      farFoot: [5, -10],
      nearHand: [-12, -25],
      farHand: [17, -40],
      coat: [-3, 4],
      hair: -1,
    }),
  ],
  doubleJump: cycle(4, (a) =>
    pose({
      hip: [0, -27],
      lean: 2,
      nearFoot: [-6, -10],
      farFoot: [5, -14],
      nearHand: [-15, -34],
      farHand: [15, -36],
      coat: [-2, -11 + Math.cos(a) * 4],
      spread: 13,
      hair: -2,
    }),
  ),
  fall: cycle(2, (a) =>
    pose({
      hip: [0, -24],
      lean: 1,
      nearFoot: [-6, -1],
      farFoot: [6, -6],
      nearHand: [-14, -37],
      farHand: [17, -42],
      coat: [-4, -8 + Math.cos(a) * 2],
      spread: 5,
      hair: Math.cos(a) > 0 ? -2 : -3,
    }),
  ),
  dash: cycle(2, (a) =>
    pose({
      hip: [-2, -18],
      lean: 11,
      nearFoot: [-17, -2],
      farFoot: [7, -3],
      nearHand: [-11, -25],
      farHand: [21, -25],
      coat: [-17, -3 + Math.cos(a) * 2],
      hair: -6,
    }),
  ),
} satisfies Record<string, HeroPose[]>;

export type HeroAnimation = keyof typeof HERO_POSES;
