import { expect } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import type { Enemy, EnemyParts } from '../src/enemies/Enemy';
import type { Action } from '../src/input/actions';
import { isSolidAt, parseRoom } from '../src/world/roomData';
import { createPlayer, enemyParts, RoomBody } from './helpers';

export const FLOOR = 288;
const WIDTH = 60;
const tiles = Array.from({ length: 22 }, (_, y) =>
  y === 0 || y >= 18 ? '#'.repeat(WIDTH) : `#${'.'.repeat(WIDTH - 2)}#`,
);
const blank = {
  world: null,
  theme: 'crypt',
  map: null,
  doors: [],
  enemies: [],
  hordes: [],
  props: [],
  hints: [],
  lends: [],
};
export const room = parseRoom({ ...blank, id: 'X', name: 'x', spawn: { x: 4, y: 17 }, tiles }, 'x');

/** Arena fechada com a colisão de verdade. O jogador começa em x = 200, virado para a direita. */
export function arena(
  spawn: (parts: EnemyParts) => Enemy[],
  { random = 0.5, sees = true, place = room }: { random?: number; sees?: boolean; place?: typeof room } = {},
) {
  const body = new RoomBody(place, 200, FLOOR);
  const kit = createPlayer(body);
  const { bus, input, player, vitals } = kit;
  const bodies = [body];
  const log: string[] = [];
  const parts = enemyParts(kit, 0, FLOOR, {
    solidAt: (x, y) => isSolidAt(place, x, y),
    random: () => random,
    sees: () => sees,
    createBody: (x, y, width, height) => {
      const enemyBody = new RoomBody(place, x, y, { width, height });
      bodies.push(enemyBody);
      return enemyBody;
    },
  });
  const enemies = spawn(parts);
  bus.on('enemy:shot', () => log.push('tiro'));
  bus.on('combat:blocked', () => log.push('bloqueio'));
  bus.on('combat:hit', ({ target }) => log.push(`acertou ${target}`));
  const step = (times = 1) => {
    for (let i = 0; i < times; i++) {
      input.tick(STEP_SECONDS);
      player.fixedUpdate(STEP_SECONDS);
      for (const enemy of enemies) enemy.fixedUpdate(STEP_SECONDS);
      parts.projectiles.fixedUpdate(STEP_SECONDS);
      for (const each of bodies) each.step();
    }
  };
  const tap = (action: Action) => {
    input.press(action, 'toque');
    step();
    input.release(action, 'toque');
  };
  const until = (condition: () => boolean, seconds = 10) => {
    let steps = 0;
    for (; steps < seconds * 60 && !condition(); steps++) step();
    expect(condition()).toBe(true);
    return steps / 60;
  };
  step(2);
  return { ...kit, body, parts, log, step, tap, until, vitals };
}
