import type Phaser from 'phaser';

const SHADE = '4, 9, 14';

/** Mancha escura e macia debaixo de quem está em pé. */
export function paintGroundShadow(
  ctx: CanvasRenderingContext2D,
  { width, height }: { width: number; height: number },
): void {
  for (let step = 0; step < 4; step++) {
    ctx.fillStyle = `rgba(${SHADE}, 0.3)`;
    const inset = step * 3;
    for (let y = 0; y < height; y++) {
      const t = (y + 0.5 - height / 2) / (height / 2 - step * 0.6);
      if (Math.abs(t) >= 1) continue;
      const half = Math.round((width / 2 - inset) * Math.sqrt(1 - t * t));
      ctx.fillRect(width / 2 - half, y, half * 2, 1);
    }
  }
}

/** Sombra que escorre por baixo de plataformas e tetos, em degraus como o resto do desenho. */
export function paintOverhang(
  ctx: CanvasRenderingContext2D,
  { width, height }: { width: number; height: number },
): void {
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    ctx.fillStyle = `rgba(${SHADE}, ${0.72 * (1 - i / steps) ** 1.4})`;
    ctx.fillRect(0, Math.round((i * height) / steps), width, Math.ceil(height / steps));
  }
}

/** Breu em volta da luz que acompanha o Paulinho. O centro é transparente. */
export function paintGloom(ctx: CanvasRenderingContext2D, texture: Phaser.Textures.CanvasTexture): void {
  const { width, height } = texture;
  ctx.save();
  ctx.scale(1, height / width);
  const half = width / 2;
  const light = ctx.createRadialGradient(half, half, half * 0.14, half, half, half);
  light.addColorStop(0, `rgba(${SHADE}, 0)`);
  light.addColorStop(0.3, `rgba(${SHADE}, 0.3)`);
  light.addColorStop(0.55, `rgba(${SHADE}, 0.62)`);
  light.addColorStop(1, `rgba(${SHADE}, 0.86)`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, width);
  ctx.restore();
}

/** Brilho redondo somado por cima: velas, brasas e bolas de fogo. Branco, para receber a cor depois. */
export function paintGlow(ctx: CanvasRenderingContext2D, { width }: { width: number }): void {
  const half = width / 2;
  const light = ctx.createRadialGradient(half, half, 0, half, half, half);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  light.addColorStop(0.35, 'rgba(255, 255, 255, 0.28)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, width);
}
