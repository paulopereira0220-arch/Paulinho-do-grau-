import { PixelCanvas } from '../../art/PixelCanvas';
import { grain } from '../../art/noise';

export const PROJECTILE_FRAME = { width: 34, height: 28, originX: 17, originY: 14 } as const;
export const PROJECTILE_FRAMES = 4;

/** Bola de fogo indo para a direita, com a cauda tremendo. */
export function drawFireball(frame: number): PixelCanvas {
  const { width, height, originX, originY } = PROJECTILE_FRAME;
  const canvas = new PixelCanvas(width, height, originX, originY);
  const wag = Math.sin((frame / PROJECTILE_FRAMES) * Math.PI * 2);
  canvas.stroke([0, 0], [-13, wag * 3], 10, 1, '#c2521a');
  canvas.stroke([0, -2], [-10, -4 + wag * 2], 5, 1, '#ff7a1a');
  canvas.ellipse(1, 0, 6, 6, '#ff7a1a');
  canvas.ellipse(2, 0, 4, 4, '#ffb04a');
  canvas.ellipse(3, 0, 2, 2, '#fff2d0');
  return canvas;
}

/** Onda de choque: pedras e poeira levantando do chão. O pé da onda fica na linha de baixo. */
export function drawShockwave(frame: number): PixelCanvas {
  const { width, height } = PROJECTILE_FRAME;
  const canvas = new PixelCanvas(width, height, 17, 27);
  for (let i = -3; i <= 3; i++) {
    const tall = 15 - Math.abs(i) * 3.4 + ((i * 5 + frame * 3) % 4) * 1.6;
    canvas.polygon(
      [
        [i * 4 - 3, 0],
        [i * 4 + 1, -tall],
        [i * 4 + 4, 0],
      ],
      '#c2521a',
    );
    canvas.polygon(
      [
        [i * 4 - 2, 0],
        [i * 4 + 1, -tall + 4],
        [i * 4 + 3, 0],
      ],
      '#ff9a3c',
    );
  }
  for (let i = 0; i < 5; i++) canvas.rect(-12 + i * 6, -14 - ((i * 7 + frame * 4) % 9), 2, 2, '#e8dcc0');
  canvas.rect(-13, -2, 26, 2, '#ffe0a8');
  return canvas;
}

/** Chão na última linha, centro na coluna 24. */
export const GEYSER_FRAME = { width: 48, height: 96 } as const;
export const GEYSER_FRAMES = 6;

/** Coluna de sangue que explode do chão. Os quadros vão do começo ao fim. */
export function drawGeyser(frame: number): PixelCanvas {
  const canvas = new PixelCanvas(GEYSER_FRAME.width, GEYSER_FRAME.height, 24, 95);
  const t = frame / (GEYSER_FRAMES - 1);
  const tall = [46, 84, 90, 82, 58, 26][frame]!;
  const wide = [9, 12, 11, 10, 7, 4][frame]!;
  for (let y = 0; y < tall; y++) {
    const up = y / tall;
    const sway = Math.sin(y / 7 + frame * 2) * 2 * up;
    const half = wide * (1 - up * 0.45) + (up < 0.12 ? (0.12 - up) * 60 : 0) + (grain(y >> 1, frame, 4) - 0.5) * 3;
    for (let x = Math.round(-half); x <= half; x++) {
      const edge = Math.abs(x) / half;
      // No fim ela se desmancha em fios.
      if (grain(x, y >> 2, 7) < (t - 0.45) * 1.1) continue;
      const flow = grain(x, (y + frame * 11) >> 3, 2);
      const color =
        edge > 0.8 ? '#460706' : edge > 0.5 ? '#8a0c0a' : flow > 0.72 ? '#ff5a3c' : flow > 0.4 ? '#d01c12' : '#a3100c';
      canvas.set(x + sway, -y, color);
    }
  }
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (4 + grain(i, 1, 3) * (8 + t * 12));
    canvas.ellipse(x, -tall * (0.35 + grain(i, 2, 3) * 0.7) + t * 16, 1.4, 1.8, i % 3 ? '#a3100c' : '#e02a1c');
  }
  return canvas;
}
