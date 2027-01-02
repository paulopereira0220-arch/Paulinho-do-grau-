import type Phaser from 'phaser';

/** As três cores dos anéis e do sangue nos GIFs do dono. */
export const WAVE_COLORS = { dark: 0x41051a, red: 0xe61326, bright: 0xff654f } as const;
const MAX_BLOCKS = 150;

/** Anel ondulado de sangue escuro com faíscas, como o do GIF. Achatado, é o que corre pelo chão. */
export function drawWave(
  g: Phaser.GameObjects.Graphics,
  {
    x,
    y,
    rx,
    ry,
    thick,
    time,
    alpha,
  }: { x: number; y: number; rx: number; ry: number; thick: number; time: number; alpha: number },
): void {
  const count = Math.min(MAX_BLOCKS, Math.max(24, Math.round((Math.PI * (rx + ry)) / 5)));
  const size = Math.max(thick, ((Math.PI * (rx + ry)) / count) * 1.25);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const wobble = 1 + Math.sin(angle * 9 + time * 7) * 0.035 + Math.sin(angle * 4 - time * 5) * 0.03;
    const px = Math.round(x + Math.cos(angle) * rx * wobble);
    const py = Math.round(y + Math.sin(angle) * ry * wobble);
    const tall = Math.max(2, size * (ry < rx * 0.5 ? 0.5 : 1));
    g.fillStyle(WAVE_COLORS.dark, alpha).fillRect(px - size / 2, py - tall / 2, size, tall);
    const spark = (i * 7 + Math.floor(time * 20)) % 11;
    if (spark < 3)
      g.fillStyle(spark === 0 ? WAVE_COLORS.bright : WAVE_COLORS.red, alpha).fillRect(
        px - 1,
        py - 1,
        spark === 2 ? 4 : 2,
        2,
      );
  }
}

/** Rasgo de sangue que desce do punho até o chão: é o que alcança o Paulinho, bem mais baixo que ele. */
export function drawCrescent(
  g: Phaser.GameObjects.Graphics,
  { x, y, facing, reach, progress }: { x: number; y: number; facing: 1 | -1; reach: number; progress: number },
): void {
  const head = -1.25 + progress * 3.1;
  const layers = [
    { color: WAVE_COLORS.dark, wide: 13, back: 1.5 },
    { color: WAVE_COLORS.red, wide: 8, back: 1.2 },
    { color: WAVE_COLORS.bright, wide: 3, back: 0.8 },
  ];
  const fade = Math.min(1, (1 - progress) * 2.2);
  for (const { color, wide, back } of layers) {
    g.fillStyle(color, fade);
    for (let i = 0; i <= 22; i++) {
      const angle = head - (i / 22) * back;
      if (angle < -1.25 || angle > 1.2) continue;
      const size = Math.max(1, wide * (1 - i / 22));
      g.fillRect(
        Math.round(x + Math.cos(angle) * reach * facing - size / 2),
        Math.round(y + Math.sin(angle) * reach * 0.92 - size / 2),
        size,
        size,
      );
    }
  }
}
