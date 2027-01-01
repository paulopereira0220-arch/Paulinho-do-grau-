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
  // Golpes: um quadro por fase (preparação, acerto, recuperação).
  attack1: [
    pose({ lean: -3, nearFoot: [-9, 0], farFoot: [7, 0], nearHand: [-15, -46], farHand: [13, -27], coat: [3, 0] }),
    pose({
      hip: [2, -23],
      lean: 7,
      nearFoot: [-10, 0],
      farFoot: [10, 0],
      nearHand: [25, -20],
      farHand: [-4, -24],
      coat: [-7, -2],
      hair: -3,
    }),
    pose({
      hip: [2, -23],
      lean: 6,
      nearFoot: [-10, 0],
      farFoot: [10, 0],
      nearHand: [19, -15],
      farHand: [-2, -23],
      coat: [-3, 0],
      hair: -1,
    }),
  ],
  attack2: [
    pose({
      hip: [1, -22],
      lean: 6,
      nearFoot: [-10, 0],
      farFoot: [9, 0],
      nearHand: [4, -17],
      farHand: [14, -14],
      coat: [2, 0],
    }),
    pose({
      hip: [2, -24],
      lean: 5,
      nearFoot: [-10, 0],
      farFoot: [10, 0],
      nearHand: [-12, -22],
      farHand: [27, -45],
      coat: [-7, -3],
      hair: -3,
    }),
    pose({
      hip: [2, -24],
      lean: 3,
      nearFoot: [-10, 0],
      farFoot: [10, 0],
      nearHand: [-11, -23],
      farHand: [20, -48],
      coat: [-3, 0],
      hair: -1,
    }),
  ],
  attack3: [
    pose({
      hip: [-3, -21],
      lean: -5,
      nearFoot: [-12, 0],
      farFoot: [7, 0],
      nearHand: [-20, -44],
      farHand: [3, -56],
      coat: [4, 1],
      hair: 1,
    }),
    pose({
      hip: [4, -19],
      lean: 11,
      nearFoot: [-15, 0],
      farFoot: [13, 0],
      nearHand: [31, -18],
      farHand: [33, -32],
      coat: [-13, -4],
      hair: -5,
    }),
    pose({
      hip: [4, -19],
      lean: 10,
      nearFoot: [-15, 0],
      farFoot: [13, 0],
      nearHand: [26, -10],
      farHand: [29, -14],
      coat: [-6, 0],
      hair: -2,
    }),
  ],
  airAttack: [
    pose({
      hip: [0, -26],
      lean: -3,
      nearFoot: [-8, -6],
      farFoot: [5, -11],
      nearHand: [-14, -50],
      farHand: [8, -54],
      coat: [-2, -5],
      spread: 4,
    }),
    pose({
      hip: [0, -26],
      lean: 9,
      nearFoot: [-10, -8],
      farFoot: [3, -12],
      nearHand: [23, -16],
      farHand: [26, -22],
      coat: [-9, -12],
      spread: 6,
      hair: -4,
    }),
    pose({
      hip: [0, -26],
      lean: 7,
      nearFoot: [-9, -5],
      farFoot: [4, -10],
      nearHand: [14, -12],
      farHand: [18, -14],
      coat: [-6, -9],
      spread: 4,
      hair: -3,
    }),
  ],
  dimensional: [
    pose({
      hip: [-4, -20],
      lean: -4,
      nearFoot: [-14, 0],
      farFoot: [9, 0],
      nearHand: [-22, -27],
      farHand: [13, -32],
      coat: [9, -6],
      spread: 5,
      hair: 2,
    }),
    pose({
      hip: [5, -19],
      lean: 11,
      nearFoot: [-17, 0],
      farFoot: [14, 0],
      nearHand: [34, -25],
      farHand: [-4, -26],
      coat: [-18, -6],
      spread: 4,
      hair: -6,
    }),
    pose({
      hip: [4, -18],
      lean: 9,
      nearFoot: [-16, 0],
      farFoot: [13, 0],
      nearHand: [24, -12],
      farHand: [4, -18],
      coat: [-6, 0],
      hair: -1,
    }),
  ],
  parry: [
    pose({ lean: 1, nearHand: [15, -40], farHand: [18, -30] }),
    pose({
      hip: [-1, -22],
      lean: 2,
      nearFoot: [-10, 0],
      farFoot: [8, 0],
      nearHand: [16, -42],
      farHand: [19, -29],
      coat: [-5, -2],
    }),
    pose({
      hip: [0, -21],
      lean: 5,
      nearFoot: [-10, 0],
      farFoot: [8, 0],
      nearHand: [3, -14],
      farHand: [15, -15],
      coat: [1, 0],
    }),
  ],
  execute: [
    pose({
      hip: [-2, -22],
      lean: 4,
      nearFoot: [-13, 0],
      farFoot: [10, 0],
      nearHand: [-18, -46],
      farHand: [29, -34],
      coat: [5, -3],
      hair: 1,
    }),
    pose({
      hip: [5, -19],
      lean: 12,
      nearFoot: [-16, 0],
      farFoot: [14, 0],
      nearHand: [35, -22],
      farHand: [30, -34],
      coat: [-14, -5],
      hair: -5,
    }),
    pose({
      hip: [0, -23],
      lean: -3,
      nearFoot: [-12, 0],
      farFoot: [10, 0],
      nearHand: [-19, -34],
      farHand: [17, -46],
      coat: [7, -3],
      spread: 4,
      hair: 2,
    }),
  ],
  hurt: [
    pose({
      hip: [-2, -22],
      lean: -8,
      nearFoot: [-7, -1],
      farFoot: [9, -3],
      nearHand: [-12, -38],
      farHand: [11, -40],
      coat: [8, -3],
      hair: 3,
    }),
  ],
  dead: [
    pose({
      hip: [-3, -11],
      lean: 7,
      nearFoot: [-15, 0],
      farFoot: [5, 0],
      nearHand: [3, -3],
      farHand: [15, -3],
      coat: [-3, 7],
      hair: 1,
    }),
  ],
} satisfies Record<string, HeroPose[]>;

export type HeroAnimation = keyof typeof HERO_POSES;
