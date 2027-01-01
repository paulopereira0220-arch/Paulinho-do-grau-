import { describe, expect, it } from 'vitest';
import { PixelCanvas } from '../src/art/PixelCanvas';
import { ENEMY_ART, type EnemyArt } from '../src/enemies/sprites/enemyArt';
import { cutDemon } from '../src/enemies/sprites/demonParts';
import { drawPose, frameOf } from '../src/enemies/sprites/rig';

/** Desenho de mentira em que cada pixel tem um número só dele. */
function numbered(width: number, height: number): PixelCanvas {
  const canvas = new PixelCanvas(width, height);
  canvas.data.forEach((_, i) => (canvas.data[i] = i + 1));
  return canvas;
}

const arts = Object.entries<EnemyArt>(ENEMY_ART);

describe('desenhos do dono', () => {
  it('os pedaços da morte do demônio, juntos, são o desenho original', () => {
    const { width, height } = ENEMY_ART.hornedDemon.rig;
    const source = numbered(width, height);
    const pieces = cutDemon(source);
    source.data.forEach((value, i) => {
      const found = pieces.map(({ canvas }) => canvas.data[i]).filter((pixel) => pixel !== 0);
      expect(found).toEqual([value]);
    });
    for (const { name, canvas } of pieces) expect(canvas.data.filter(Boolean).length, name).toBeGreaterThan(20);
  });

  it.each(arts)('%s parado é o desenho original, pixel por pixel', (_id, { rig }) => {
    const source = numbered(rig.width, rig.height);
    const frame = drawPose(source, rig, {});
    const { originX, originY, width } = frameOf(rig);
    const left = originX - rig.centerX;
    const top = originY - rig.height;
    for (let y = 0; y < rig.height; y++) {
      for (let x = 0; x < rig.width; x++) {
        expect(frame.data[(y + top) * width + x + left]).toBe(source.data[y * rig.width + x]);
      }
    }
    expect(frame.data.filter((value) => value > 0)).toHaveLength(rig.width * rig.height);
  });

  it.each(arts)('%s nunca ganha cor nova nem perde a cabeça para fora do quadro', (_id, { rig, poses }) => {
    const source = numbered(rig.width, rig.height);
    const known = new Set(source.data);
    for (const pose of Object.values(poses).flat()) {
      const frame = drawPose(source, rig, pose);
      const used = new Set(frame.data);
      used.delete(0);
      for (const value of used) expect(known.has(value)).toBe(true);
      // A primeira linha do desenho aparece inteira em todas as poses.
      for (let x = 0; x < rig.width; x++) expect(used.has(x + 1)).toBe(true);
    }
  });
});
