import { PixelCanvas } from '../art/PixelCanvas';
import { random } from '../art/noise';

/** Sangue bem escuro: o vermelho vivo continua sendo do Paulinho. */
export const BLOOD = {
  dark: '#3d0508',
  base: '#760b10',
  light: '#ab1519',
  shine: '#d9413a',
  bone: '#d8cdb0',
  boneShade: '#8d8164',
};

export const BLOOD_FRAME = { width: 26, height: 16 } as const;
export const DROP_KINDS = 4;
export const STAIN_KINDS = 6;
export const SMEAR_KINDS = 3;
export const GIBS = ['meat', 'flesh', 'bone', 'rib', 'skull', 'hand'] as const;

const create = (originX: number, originY: number) =>
  new PixelCanvas(BLOOD_FRAME.width, BLOOD_FRAME.height, originX, originY);

function drop(kind: number): PixelCanvas {
  const canvas = create(13, 8);
  const size = 0.8 + kind * 0.7;
  canvas.ellipse(0, 0, size, size, BLOOD.base);
  if (kind > 1) canvas.set(-1, -1, BLOOD.shine);
  else canvas.set(0, 0, BLOOD.light);
  return canvas;
}

/** Poça sobre a laje, com fios escorrendo pela frente da pedra. */
function stain(kind: number): PixelCanvas {
  const canvas = create(13, 0);
  const next = random(kind * 71 + 11);
  const half = 3 + kind * 1.7;
  canvas.rect(-half, 0, half * 2, 1, BLOOD.light);
  canvas.rect(-half - 1, 1, half * 2 + 2, 1, BLOOD.base);
  canvas.rect(-half * 0.7, 2, half * 1.4, 1, BLOOD.dark);
  for (let i = 0; i < 2 + kind; i++) {
    const x = (next() - 0.5) * half * 1.8;
    const length = 2 + next() * (3 + kind * 1.6);
    canvas.rect(x, 1, 1, length, BLOOD.base);
    canvas.set(x, 1 + length, BLOOD.light);
  }
  canvas.rect(-half * 0.5, 0, 2, 1, BLOOD.shine);
  return canvas;
}

/** Respingo que bateu na parede e escorreu. */
function smear(kind: number): PixelCanvas {
  const canvas = create(13, 2);
  canvas.ellipse(0, 0, 1.6 + kind * 0.6, 1.4, BLOOD.base);
  canvas.rect(0, 0, 1, 5 + kind * 3, BLOOD.base);
  canvas.rect(-1, 0, 1, 2 + kind * 2, BLOOD.dark);
  canvas.set(0, 5 + kind * 3, BLOOD.light);
  return canvas;
}

function gib(kind: (typeof GIBS)[number]): PixelCanvas {
  const canvas = create(13, 8);
  if (kind === 'meat' || kind === 'flesh') {
    const big = kind === 'meat' ? 1 : 0.7;
    canvas.ellipse(0, 0, 4 * big, 3 * big, BLOOD.base);
    canvas.ellipse(-1, -1, 2.2 * big, 1.4 * big, BLOOD.light);
    canvas.rect(1, 1, 2, 1, BLOOD.dark);
    canvas.set(-2, -1, BLOOD.shine);
  } else if (kind === 'bone') {
    canvas.stroke([-4, 1], [4, -1], 2, 2, BLOOD.bone);
    for (const [x, y] of [
      [-5, 0],
      [-4, 2],
      [4, -2],
      [5, 0],
    ] as const)
      canvas.rect(x, y, 2, 2, BLOOD.bone);
    canvas.rect(2, -1, 3, 2, BLOOD.base);
  } else if (kind === 'rib') {
    canvas.path(
      [
        [-4, 2],
        [-2, -2],
        [2, -3],
        [4, 0],
      ],
      2,
      1,
      BLOOD.bone,
    );
    canvas.rect(-5, 1, 3, 2, BLOOD.light);
  } else if (kind === 'skull') {
    canvas.ellipse(0, -1, 4, 3.6, BLOOD.bone);
    canvas.rect(-1, 2, 4, 2, BLOOD.boneShade);
    canvas.rect(0, -1, 2, 2, BLOOD.dark);
    canvas.rect(3, -1, 1, 2, BLOOD.dark);
    canvas.polygon(
      [
        [-4, -2],
        [-1, -5],
        [0, -2],
      ],
      BLOOD.base,
    );
  } else {
    canvas.ellipse(0, 0, 3, 2.4, '#4a4c52');
    for (const y of [-2, 0, 2]) canvas.stroke([2, y * 0.6], [5, y], 1, 1, '#767982');
    canvas.rect(-4, -1, 2, 3, BLOOD.light);
  }
  return canvas;
}

export const bloodFrames = () => [
  ...Array.from({ length: DROP_KINDS }, (_, i) => ({ name: `drop-${i}`, draw: () => drop(i) })),
  ...Array.from({ length: STAIN_KINDS }, (_, i) => ({ name: `stain-${i}`, draw: () => stain(i) })),
  ...Array.from({ length: SMEAR_KINDS }, (_, i) => ({ name: `smear-${i}`, draw: () => smear(i) })),
  ...GIBS.map((name) => ({ name, draw: () => gib(name) })),
];
