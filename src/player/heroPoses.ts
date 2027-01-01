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
  /** Ondulação do casaco e do cabelo: fase (0 a 2π) e força, em pixels. */
  wave: number;
  flutter: number;
  /** Olhos fechados (piscada) e cabeça mais baixa ou mais alta. */
  blink: boolean;
  nod: number;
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
  wave: 0,
  flutter: 1,
  blink: false,
  nod: 0,
};

const pose = (changes: Partial<HeroPose>): HeroPose => ({ ...BASE, ...changes });
const TURN = Math.PI * 2;
const cycle = (count: number, make: (angle: number) => HeroPose): HeroPose[] =>
  Array.from({ length: count }, (_, i) => make((i / count) * TURN));

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerpPoint = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Pose no meio do caminho entre duas. Com t maior que 1, passa do ponto: dá peso ao golpe. */
function mix(a: HeroPose, b: HeroPose, t: number): HeroPose {
  const foot = (from: Point, to: Point): Point => {
    const [x, y] = lerpPoint(from, to, t);
    return [x, Math.min(0, y)];
  };
  return {
    hip: lerpPoint(a.hip, b.hip, t),
    lean: lerp(a.lean, b.lean, t),
    nearFoot: foot(a.nearFoot, b.nearFoot),
    farFoot: foot(a.farFoot, b.farFoot),
    nearHand: lerpPoint(a.nearHand, b.nearHand, t),
    farHand: lerpPoint(a.farHand, b.farHand, t),
    coat: lerpPoint(a.coat, b.coat, t),
    spread: lerp(a.spread, b.spread, t),
    hair: lerp(a.hair, b.hair, t),
    wave: lerp(a.wave, b.wave, t),
    flutter: lerp(a.flutter, b.flutter, t),
    blink: t < 0.5 ? a.blink : b.blink,
    nod: lerp(a.nod, b.nod, t),
  };
}

/** Passa por várias poses em um número de quadros, com o casaco ondulando no caminho. */
function through(keys: readonly HeroPose[], count: number, flutter = 1.5): HeroPose[] {
  return Array.from({ length: count }, (_, i) => {
    const position = count === 1 ? 0 : (i / (count - 1)) * (keys.length - 1);
    const index = Math.min(keys.length - 2, Math.floor(position));
    return { ...mix(keys[index]!, keys[index + 1]!, position - index), wave: i * 1.1, flutter };
  });
}

/** Quantos quadros cada fase de um golpe tem. */
export const PHASE_FRAMES = { windup: 3, active: 2, recovery: 4 } as const;

const GUARD = pose({ nearHand: [-12, -23], farHand: [15, -36], coat: [-1, 0] });

/** Monta um golpe a partir de três poses-chave: preparação, acerto e recuperação. */
function action(windup: HeroPose, hit: HeroPose, rest: HeroPose, from = GUARD): HeroPose[] {
  return [
    mix(from, windup, 0.5),
    mix(from, windup, 0.9),
    mix(from, windup, 1.08),
    mix(windup, hit, 1.1),
    hit,
    mix(hit, rest, 0.5),
    rest,
    mix(rest, GUARD, 0.4),
    mix(rest, GUARD, 0.8),
  ].map((frame, i) => ({ ...frame, wave: i * 1.3, flutter: 2 }));
}

const idle = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * TURN;
  const breath = Math.sin(a) * 0.9;
  return pose({
    hip: [0, -24 + Math.max(0, breath) * 0.8],
    lean: 1 + Math.sin(a) * 0.5,
    nearHand: [-12 + Math.sin(a + 0.6) * 0.8, -23 + breath],
    // A mão da frente, erguida como no desenho, mexe as garras devagar.
    farHand: [15 + Math.sin(a + 1) * 0.9, -36 + Math.sin(a + 0.4) * 1.5],
    coat: [Math.sin(a) * 2 - 1, 0],
    hair: Math.sin(a + 1) * 0.9 - 0.5,
    wave: a,
    flutter: 1.3,
    blink: i === 11,
    nod: breath > 0.4 ? 1 : 0,
  });
});

/** Um pé na corrida: metade do tempo apoiado indo para trás, metade no ar voltando para a frente. */
function runningFoot(cycleTime: number): Point {
  const t = ((cycleTime % 1) + 1) % 1;
  if (t < 0.5) return [13 - t * 2 * 27, 0];
  const air = (t - 0.5) * 2;
  const ease = air * air * (3 - 2 * air);
  // O calcanhar sobe logo que sai do chão: é isso que dá a sensação de velocidade.
  return [-14 + ease * 27, -Math.sin(air ** 0.75 * Math.PI) * 12];
}

const run = Array.from({ length: 12 }, (_, i) => {
  const t = i / 12;
  const a = t * TURN;
  const swing = Math.cos(a);
  return pose({
    // Afunda quando o pé bate no chão e sobe no meio da passada.
    hip: [0, -22.5 - Math.sin(a * 2 - 0.6) * 1.8],
    lean: 7 + Math.sin(a * 2) * 0.8,
    nearFoot: runningFoot(t),
    farFoot: runningFoot(t + 0.5),
    nearHand: [-3 - swing * 12, -25 - Math.abs(swing) * 4],
    farHand: [9 + swing * 11, -27 - Math.abs(swing) * 4],
    coat: [-12 + Math.sin(a * 2) * 2, -4 + Math.cos(a * 2) * 2.5],
    hair: -3.5 + Math.sin(a * 2) * 1.2,
    wave: a * 2,
    flutter: 3,
    nod: Math.sin(a * 2 - 0.6) > 0.3 ? 0 : 1,
  });
});

/** Quadros de cada animação. Os nomes são os mesmos da lista em docs/ART_GUIDE.md. */
export const HERO_POSES = {
  idle,
  run,
  /** Subindo com força, corpo esticado. */
  jump: cycle(4, (a) =>
    pose({
      hip: [0, -26],
      lean: 3,
      nearFoot: [-8, -1],
      farFoot: [5, -11],
      nearHand: [-12, -24],
      farHand: [17, -43],
      coat: [-4, 5],
      hair: 0,
      wave: a,
      flutter: 2,
    }),
  ),
  /** Topo do pulo: recolhe as pernas e o casaco começa a abrir. */
  apex: cycle(4, (a) =>
    pose({
      hip: [0, -26],
      lean: 2,
      nearFoot: [-6, -8],
      farFoot: [6, -13],
      nearHand: [-15, -31],
      farHand: [17, -40],
      coat: [-4, -2],
      spread: 4,
      hair: -1,
      wave: a,
      flutter: 2.5,
    }),
  ),
  /** O casaco abre e bate como um par de asas. */
  doubleJump: Array.from({ length: 8 }, (_, i) => {
    const beat = Math.sin((i / 7) * Math.PI * 1.5);
    const tuck = Math.sin((i / 7) * Math.PI);
    return pose({
      hip: [0, -27 + tuck],
      lean: 2 + tuck * 2,
      nearFoot: [-6, -6 - tuck * 8],
      farFoot: [5, -9 - tuck * 8],
      nearHand: [-16 - tuck * 3, -28 - beat * 15],
      farHand: [16 + tuck * 3, -29 - beat * 15],
      coat: [-2, -6 - beat * 12],
      spread: 8 + tuck * 9,
      hair: -1 - beat * 3,
      wave: i * 1.4,
      flutter: 3,
    });
  }),
  fall: cycle(4, (a) =>
    pose({
      hip: [0, -25],
      lean: 0,
      nearFoot: [-7, -2 + Math.sin(a)],
      farFoot: [6, -7 - Math.sin(a)],
      nearHand: [-15, -39 + Math.cos(a)],
      farHand: [17, -44 - Math.cos(a)],
      coat: [-4, -11],
      spread: 6,
      hair: -3,
      wave: a,
      flutter: 3.5,
    }),
  ),
  /** Dobra os joelhos ao tocar o chão e se ergue. */
  land: through(
    [
      pose({
        hip: [0, -15],
        lean: 5,
        nearFoot: [-10, 0],
        farFoot: [9, 0],
        nearHand: [-14, -12],
        farHand: [15, -16],
        coat: [-3, -8],
        spread: 7,
        hair: 2,
        nod: 1,
      }),
      pose({
        hip: [0, -18],
        lean: 4,
        nearFoot: [-9, 0],
        farFoot: [8, 0],
        nearHand: [-14, -18],
        farHand: [15, -24],
        coat: [-2, 1],
        spread: 3,
        hair: 1,
      }),
      GUARD,
    ],
    5,
    2.5,
  ),
  /** Freia e vira: o corpo inclina para trás enquanto o pé segura. */
  turn: through(
    [
      pose({
        hip: [-4, -20],
        lean: -4,
        nearFoot: [-12, 0],
        farFoot: [11, 0],
        nearHand: [-15, -30],
        farHand: [12, -25],
        coat: [12, -4],
        spread: 2,
        hair: 3,
      }),
      pose({
        hip: [-1, -21],
        lean: 3,
        nearFoot: [-10, 0],
        farFoot: [9, 0],
        nearHand: [-12, -26],
        farHand: [12, -30],
        coat: [2, -3],
        hair: 0,
      }),
    ],
    3,
    3,
  ),
  dash: cycle(4, (a) =>
    pose({
      hip: [-2, -17],
      lean: 12,
      nearFoot: [-18, -2],
      farFoot: [7, -3],
      nearHand: [-13, -23],
      farHand: [22, -25],
      coat: [-19, -4],
      hair: -6,
      wave: a,
      flutter: 4,
    }),
  ),
  // Golpes: preparação, acerto e recuperação. Os quadros do meio são calculados por `action`.
  attack1: action(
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
  ),
  attack2: action(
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
  ),
  attack3: action(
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
  ),
  airAttack: action(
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
  ),
  dimensional: action(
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
  ),
  parry: action(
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
  ),
  execute: action(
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
  ),
  hurt: through(
    [
      pose({
        hip: [-3, -23],
        lean: -10,
        nearFoot: [-6, -2],
        farFoot: [10, -5],
        nearHand: [-10, -42],
        farHand: [13, -44],
        coat: [10, -5],
        hair: 4,
        blink: true,
      }),
      pose({
        hip: [-2, -21],
        lean: -4,
        nearFoot: [-9, 0],
        farFoot: [8, 0],
        nearHand: [-13, -28],
        farHand: [12, -30],
        coat: [3, 0],
        hair: 1,
      }),
    ],
    4,
    3,
  ),
  /** Cambaleia, cai de joelhos e tomba para a frente. */
  dead: through(
    [
      pose({
        hip: [-3, -23],
        lean: -9,
        nearFoot: [-8, 0],
        farFoot: [9, -3],
        nearHand: [-12, -40],
        farHand: [12, -42],
        coat: [9, -4],
        hair: 3,
        blink: true,
      }),
      pose({
        hip: [-2, -14],
        lean: 1,
        nearFoot: [-13, 0],
        farFoot: [5, 0],
        nearHand: [-9, -14],
        farHand: [13, -18],
        coat: [2, -3],
        spread: 5,
        hair: 0,
        blink: true,
      }),
      pose({
        hip: [-3, -11],
        lean: 7,
        nearFoot: [-15, 0],
        farFoot: [5, 0],
        nearHand: [3, -3],
        farHand: [15, -3],
        coat: [-3, 7],
        hair: 1,
        blink: true,
        nod: 2,
      }),
      pose({
        hip: [-3, -10],
        lean: 9,
        nearFoot: [-15, 0],
        farFoot: [5, 0],
        nearHand: [4, -2],
        farHand: [17, -2],
        coat: [-3, 7],
        hair: 2,
        blink: true,
        nod: 3,
      }),
    ],
    9,
    1.5,
  ),
  /** Ajoelha um pouco e leva o frasco à boca; o líquido desce em goles. */
  heal: cycle(6, (angle) =>
    pose({
      hip: [-1, -21 + Math.sin(angle)],
      lean: -1,
      nearFoot: [-9, 0],
      farFoot: [7, 0],
      nearHand: [7, -41 + Math.sin(angle)],
      farHand: [9, -24],
      coat: [-1, 3],
      wave: angle,
      flutter: 1.5,
      blink: true,
      nod: -1,
    }),
  ),
} satisfies Record<string, HeroPose[]>;

export type HeroAnimation = keyof typeof HERO_POSES;

/** Pendurado e sem forças, na mão do demônio. */
export const LIMP_POSE: HeroPose = pose({
  hip: [0, -23],
  lean: -2,
  nod: 2,
  nearFoot: [-5, 0],
  farFoot: [5, -2],
  nearHand: [-11, -20],
  farHand: [9, -21],
  coat: [0, 0],
  blink: true,
});
