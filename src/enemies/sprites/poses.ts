import type { Pose } from './rig';

type Poses = Record<string, readonly Pose[]>;

const cycle = (count: number, make: (angle: number) => Pose): Pose[] =>
  Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2));

/** Passada: uma perna avança no alto enquanto a outra volta no chão. */
const stride = (angle: number, reach: number, height: number): Pick<Pose, 'back' | 'front'> => ({
  back: [Math.cos(angle) * reach, -Math.max(0, Math.sin(angle)) * height],
  front: [-Math.cos(angle) * reach, -Math.max(0, -Math.sin(angle)) * height],
});

const breathe = cycle(6, (a) => ({ drop: Math.sin(a) > 0.1 ? 1 : 0 }));
const walk = (lean: number, reach: number, height: number) =>
  cycle(8, (a) => ({ lean, drop: Math.abs(Math.cos(a)) > 0.8 ? 1 : 0, ...stride(a, reach, height) }));
const dizzy = (size: number) => cycle(8, (a) => ({ lean: Math.sin(a) * size, drop: 2, shift: Math.sin(a) }));

/** Brutamontes do chão e herege voador. Golpes têm três poses: preparação, acerto e recuperação. */
export const IMP_POSES = {
  idle: breathe,
  walk: walk(2, 2.4, 2.6),
  fly: cycle(8, (a) => ({
    lean: 1,
    lift: -Math.sin(a) * 2,
    back: [0, -1 + Math.sin(a + 1)],
    front: [0, -1 + Math.sin(a + 2.4)],
  })),
  punch: [
    { lean: -5, drop: 2, shift: -3, front: [2, 0] },
    { lean: 6, drop: 1, shift: 6, back: [2, 0], front: [7, 0] },
    { lean: 3, drop: 1, shift: 4, front: [3, 0] },
  ],
  spit: [
    { lean: -5, drop: 1, shift: -1 },
    { lean: 5, shift: 2 },
    { lean: 2, shift: 1 },
  ],
  volley: [
    { lean: -8, drop: 2, shift: -2 },
    { lean: 7, shift: 3, front: [3, 0] },
    { lean: 3, shift: 1, front: [2, 0] },
  ],
  pyre: [{ lean: 3, drop: 4, shift: 1 }, { lean: -7, lift: -2, drop: -1 }, { lean: -3 }],
  smash: [
    { lean: -7, drop: 4, shift: -3, front: [1, 0] },
    { lean: -9, lift: -2, back: [-1, -3], front: [2, -4] },
    { lean: 10, drop: 4, shift: 4, back: [-1, 0], front: [5, 0] },
  ],
  spinReady: cycle(6, (a) => ({ lean: -6, drop: 3, shift: -3 + Math.cos(a), front: [2, 0] })),
  spin: cycle(4, (a) => ({ lean: 4, drop: 1, shift: 2, ...stride(a, 3, 3) })),
  dive: [
    { lean: -6, lift: -3, back: [1, -2], front: [1, -3] },
    { lean: 12, shift: 2, back: [-2, -2], front: [-1, -4] },
    { lean: 5 },
  ],
  laugh: cycle(4, (a) => ({ lean: -2, drop: Math.sin(a) > 0.1 ? 2 : 0 })),
  scared: cycle(4, (a) => ({ lean: -4, drop: 1, shift: Math.cos(a) })),
  hurt: [{ lean: -7, shift: -2, drop: 1 }],
  stunned: dizzy(4),
  broken: cycle(4, (a) => ({ lean: 5, drop: 4 + (Math.sin(a) > 0.1 ? 1 : 0) })),
} satisfies Poses;

/** Lanceiros: a lança já aponta para a frente, então o corpo inteiro vai junto com a estocada. */
export const PIKE_POSES = {
  idle: breathe,
  walk: walk(1, 2.2, 2),
  turn: [{ lean: -2, drop: 2 }],
  thrust: [
    { lean: -3, drop: 2, shift: -5, front: [-1, 0] },
    { lean: 3, drop: 1, shift: 10, back: [4, 0], front: [11, 0] },
    { lean: 1, drop: 1, shift: 6, back: [2, 0], front: [6, 0] },
  ],
  bashReady: cycle(6, (a) => ({
    lean: 5,
    drop: 3,
    shift: -4,
    back: [-Math.abs(Math.cos(a)) * 4, -Math.abs(Math.sin(a)) * 2],
  })),
  bash: cycle(8, (a) => ({ lean: 7, drop: 2, shift: 3, ...stride(a, 4.5, 4) })),
  bashEnd: [{ lean: -4, drop: 2, shift: 2, front: [5, 0] }],
  hurt: [{ lean: -6, shift: -2, drop: 1 }],
  stunned: dizzy(4),
  broken: cycle(4, (a) => ({ lean: 6, drop: 4 + (Math.sin(a) > 0.1 ? 1 : 0) })),
} satisfies Poses;

/** Demônio de chifres: chifrada, pisão que solta a onda e investida. */
export const DEMON_POSES = {
  idle: breathe,
  walk: walk(3, 3, 3.4),
  hammer: [
    { lean: -9, drop: 2, shift: -4, front: [2, 0] },
    { lean: 17, drop: 6, shift: 8, back: [2, 0], front: [9, 0] },
    { lean: 12, drop: 5, shift: 7, front: [5, 0] },
  ],
  quake: [
    { lean: -6, front: [3, -9] },
    { lean: 4, drop: 5, front: [3, 0] },
    { lean: 3, drop: 3, front: [3, 0] },
  ],
  chargeReady: cycle(6, (a) => ({
    lean: 7,
    drop: 4,
    shift: -3,
    back: [-Math.abs(Math.cos(a)) * 5, -Math.abs(Math.sin(a)) * 2],
  })),
  charge: cycle(8, (a) => ({ lean: 13, drop: 3, shift: 3, ...stride(a, 5, 5) })),
  rake: [
    { lean: -7, drop: 1, shift: -5, back: [-1, 0] },
    { lean: 14, drop: 3, shift: 9, back: [1, 0], front: [10, 0] },
    { lean: 8, drop: 2, shift: 6, front: [5, 0] },
  ],
  leap: [
    { lean: 4, drop: 8, shift: -2 },
    { lean: 9, lift: -2, back: [-3, -5], front: [-2, -7] },
    { lean: 8, drop: 8, back: [-3, 0], front: [3, 0] },
  ],
  geyser: [
    { lean: -8, drop: 1, shift: -2 },
    { lean: 15, drop: 8, shift: 3, front: [3, 0] },
    { lean: 13, drop: 7, shift: 3, front: [3, 0] },
  ],
  roar: cycle(4, (a) => ({ lean: -8 + Math.round(Math.cos(a) * 2), drop: 2, shift: Math.cos(a) })),
  hold: cycle(4, (a) => ({ lean: 6, drop: 1, shift: 1 + Math.cos(a) })),
  tear: [{ lean: -7, drop: 2, shift: -3, front: [2, 0] }],
  hurt: [{ lean: -4, drop: 1 }],
  stunned: dizzy(6),
  broken: cycle(4, (a) => ({ lean: 9, drop: 7 + (Math.sin(a) > 0.1 ? 1 : 0) })),
} satisfies Poses;
