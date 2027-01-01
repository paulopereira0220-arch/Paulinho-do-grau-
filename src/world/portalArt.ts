import { PixelCanvas } from '../art/PixelCanvas';
import { grain, patches } from '../art/noise';

/** Chão na linha 112, centro na coluna 46. */
export const PORTAL_FRAME = { width: 92, height: 118, originX: 46, originY: 112 } as const;
export const PORTAL_FRAMES = 12;
/** Centro do redemoinho, acima do chão. */
export const PORTAL_MIDDLE = 55;

const [RX, RY] = [27, 47];
/** Do fundo escuro ao miolo de enxofre. */
const GLOW = ['#120302', '#2c0504', '#560a06', '#8e1608', '#c9340c', '#ee6a14', '#ffab2e', '#ffe27a'];
const FLESH = ['#1a0505', '#3a0a09', '#64120e', '#93211a', '#c4493a'];
const BONE = ['#4b4235', '#8a7c60', '#c9bb95', '#efe6c8'];

/** Rasgo de carne com dentes em volta de um redemoinho. Os quadros fecham a volta sem emenda. */
export function drawPortal(frame: number): PixelCanvas {
  const { width, height, originX, originY } = PORTAL_FRAME;
  const canvas = new PixelCanvas(width, height, originX, originY);
  const turn = (frame / PORTAL_FRAMES) * Math.PI * 2;
  for (let y = -RY - 9; y <= RY + 9; y++) {
    for (let x = -RX - 11; x <= RX + 11; x++) {
      const radius = Math.hypot(x / RX, y / RY);
      const angle = Math.atan2(y / RY, x / RX);
      const py = y - PORTAL_MIDDLE;
      if (py > 0) continue;
      // A borda pulsa e é irregular.
      const ragged = patches(Math.cos(angle) * 3.2 + 9, Math.sin(angle) * 3.2 + 9, 5) - 0.5;
      const rim = 1 + ragged * 0.16 + Math.sin(turn + angle * 2) * 0.012;
      if (radius < rim) {
        const arms = Math.sin(angle * 3 + Math.log(radius + 0.08) * 5.2 + turn);
        const inner = 1 - radius / rim;
        const light = 0.16 + inner * 0.72 + arms * (0.17 + inner * 0.1) + (grain(x, y + frame, 3) - 0.5) * 0.12;
        canvas.set(x, py, GLOW[Math.max(0, Math.min(GLOW.length - 1, Math.floor(light * GLOW.length)))]!);
      } else if (radius < rim + 0.17 + ragged * 0.12) {
        const depth = (radius - rim) / 0.17;
        const vein = patches(x * 0.35 + 40, y * 0.35 + 40, 8);
        const tone = (1 - depth) * 2.4 + vein * 2.6 - (x > 0 ? 0.7 : 0) + (y < 0 ? 0.3 : -0.3);
        canvas.set(x, py, FLESH[Math.max(0, Math.min(4, Math.floor(tone)))]!);
      }
    }
  }
  // Dentes virados para dentro, maiores em cima e embaixo.
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.2 + (grain(i, 1, 6) - 0.5) * 0.16;
    const long = 7 + grain(i, 2, 6) * 6 + Math.abs(Math.sin(angle)) * 4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const root = [cos * (RX + 2), sin * (RY + 2) - PORTAL_MIDDLE] as const;
    const size = Math.hypot(cos * RY, sin * RX) || 1;
    const tip = [root[0] - ((cos * RY) / size) * long, root[1] - ((sin * RX) / size) * long] as const;
    if (root[1] > -2) continue;
    canvas.stroke(root, tip, 5, 1, BONE[0]!);
    canvas.stroke([root[0] - 0.6, root[1] - 0.6], [tip[0] - 0.3, tip[1] - 0.3], 3.4, 0.8, BONE[1]!);
    canvas.stroke(
      [root[0] - 1, root[1] - 1],
      [(root[0] + tip[0]) / 2 - 0.6, (root[1] + tip[1]) / 2 - 0.6],
      1.6,
      0.6,
      BONE[2]!,
    );
  }
  // Garras de osso que prendem o rasgo no chão.
  for (const side of [-1, 1] as const) {
    const claw = [
      [side * 38, 0],
      [side * 41, -14],
      [side * 36, -30],
      [side * 27, -40],
    ] as const;
    canvas.path(claw, 9, 2, BONE[0]!);
    canvas.path(
      claw.map(([x, y]) => [x - 1, y - 0.5] as const),
      6,
      1,
      BONE[1]!,
    );
    canvas.path(
      claw.map(([x, y]) => [x - 2, y - 1] as const),
      2,
      0.8,
      BONE[2]!,
    );
    for (let i = 0; i < 5; i++) {
      const x = side * (26 + i * 4.5);
      canvas.ellipse(x, -2 - grain(i, side + 3, 4) * 2, 4, 3, i % 2 ? FLESH[1]! : '#241512');
      canvas.set(x - 1, -4, FLESH[3]!);
    }
  }
  return canvas;
}
