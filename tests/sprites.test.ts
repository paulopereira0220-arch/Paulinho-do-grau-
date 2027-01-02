import { describe, expect, it } from 'vitest';
import { PixelCanvas } from '../src/art/PixelCanvas';
import { ENEMY_ART, type EnemyArt } from '../src/enemies/sprites/enemyArt';
import { demonIdle, DEMON } from '../src/enemies/bell-ringer/demonArt';
import { cutDemon } from '../src/enemies/bell-ringer/demonParts';
import moves from '../src/enemies/widow/images/moves.json';
import { cutVictim, VICTIMS } from '../src/enemies/sprites/victimParts';
import { drawPose, frameOf } from '../src/enemies/sprites/rig';
import { combatConfig, playerViewConfig } from '../src/data';
import { cutHero } from '../src/player/heroParts';
import { HERO_ACTIONS, HERO_ANIMATIONS, HERO_FRAME, HERO_SHEET } from '../src/player/sprites/heroArt';

/** Desenho de mentira em que cada pixel tem um número só dele. */
function numbered(width: number, height: number): PixelCanvas {
  const canvas = new PixelCanvas(width, height);
  canvas.data.forEach((_, i) => (canvas.data[i] = i + 1));
  return canvas;
}

const arts = Object.entries<EnemyArt>(ENEMY_ART);

describe('desenhos do dono', () => {
  it.each([
    [
      'demônio',
      DEMON,
      ['idle', 'walk', 'charge', 'punch', 'rake', 'leap', 'leapEnd', 'geyser', 'roar', 'hold', 'tear'],
    ],
    ['viúva', moves, ['spit', 'vomit', 'spikes', 'scream', 'swim', 'dive', 'death']],
  ] as const)('%s: toda animação existe e só usa recortes da folha', (_name, { cells, anims }, needed) => {
    const known: Record<string, number[]> = anims;
    for (const name of needed) expect(Object.keys(known)).toContain(name);
    for (const [name, list] of Object.entries(known)) {
      expect(list.length, name).toBeGreaterThan(0);
      for (const index of list) expect(cells[index], name).toHaveLength(6);
    }
  });

  it('o ácido da Viúva tem uma área de dano para cada quadro do golpe', () => {
    expect(moves.hits.vomit).toHaveLength(moves.anims.vomit.length);
    expect(moves.hits.spikes).toHaveLength(moves.anims.spikes.length);
  });

  it('os pedaços da morte do demônio, juntos, são o desenho original', () => {
    const { width, height } = demonIdle();
    const source = numbered(width, height);
    const pieces = cutDemon(source);
    source.data.forEach((value, i) => {
      const found = pieces.map(({ canvas }) => canvas.data[i]).filter((pixel) => pixel !== 0);
      expect(found).toEqual([value]);
    });
    for (const { name, canvas } of pieces) expect(canvas.data.filter(Boolean).length, name).toBeGreaterThan(20);
  });

  it.each(VICTIMS)('os pedaços do agarrão de %s, juntos, são o desenho original', (id) => {
    const { rig } = ENEMY_ART[id];
    const source = numbered(rig.width, rig.height);
    const pieces = cutVictim(source, rig);
    source.data.forEach((value, i) => {
      expect(pieces.map(({ canvas }) => canvas.data[i]).filter((pixel) => pixel !== 0)).toEqual([value]);
    });
    for (const needed of ['legBack', 'legFront', 'torso', 'head'])
      expect(pieces.map(({ name }) => name)).toContain(needed);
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

describe('Paulinho', () => {
  it('os pedaços, juntos, cobrem o desenho inteiro sem repetir pixel', () => {
    const source = numbered(HERO_FRAME.width, HERO_FRAME.height);
    const pieces = cutHero(source);
    source.data.forEach((_, i) => expect(pieces.filter(({ canvas }) => canvas.data[i] !== 0)).toHaveLength(1));
  });

  it('todas as animações usam quadros que existem e têm velocidade', () => {
    for (const [name, { frames }] of Object.entries(HERO_ANIMATIONS)) {
      expect(playerViewConfig.animations[name as keyof typeof HERO_ANIMATIONS].fps, name).toBeGreaterThan(0);
      for (const frame of frames) expect(frame, name).toBeLessThan(HERO_SHEET.count);
    }
    for (const [name, { windup, active, recovery }] of Object.entries(HERO_ACTIONS)) {
      for (const phase of [windup, active, recovery]) expect(phase.length, name).toBeGreaterThan(0);
      for (const frame of [...windup, ...active, ...recovery]) expect(frame, name).toBeLessThan(HERO_SHEET.count);
    }
  });

  it('a espada alcança mais longe no fim da sequência', () => {
    const [first, second, third] = combatConfig.sword.combo.map(({ range }) => range);
    expect(second!).toBeGreaterThan(first!);
    expect(third!).toBeGreaterThan(second!);
  });
});
