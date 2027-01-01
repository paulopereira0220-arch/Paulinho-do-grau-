import { PixelCanvas } from '../../art/PixelCanvas';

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
