import { describe, expect, it } from 'vitest';
import type { AbilityId } from '../src/abilities/abilities';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { playerConfig } from '../src/data';
import { InputManager } from '../src/input/InputManager';
import { Player } from '../src/player/Player';
import { EventBus } from '../src/services/EventBus';
import { tileToWorld } from '../src/world/roomData';
import { rooms } from '../src/world/roomRegistry';
import { RoomBody } from './helpers';

const LEDGE_TOP = 12 * 16;

interface Attempt {
  /** Tile de onde sai. A saliência da sala T1 começa no tile 84. */
  tile: number;
  /** Passos até andar para a direita, até o segundo pulo e até o dash. */
  right: number;
  second: number;
  dash: number;
}

/** Tenta subir na saliência de 6 tiles da sala T1, com a colisão do mapa real. */
function climbs({ tile, right, second, dash }: Attempt, abilities: AbilityId[]): boolean {
  const input = new InputManager(new EventBus(), 'touch');
  const start = tileToWorld({ x: tile, y: 17 });
  const body = new RoomBody(rooms.get('T1')!, start.x, start.y);
  const player = new Player(playerConfig, body, input, new EventBus(), { hasAbility: (id) => abilities.includes(id) });
  for (let i = 0; i < 90; i++) {
    if (i === 3) input.press('jump', 'a');
    if (i === 3 + right) input.press('right', 'd');
    if (i === 3 + second) {
      input.release('jump', 'a');
      input.press('jump', 'b');
    }
    if (i === 3 + dash) input.press('dash', 'c');
    input.tick(STEP_SECONDS);
    player.fixedUpdate(STEP_SECONDS);
    body.step();
    if (body.onFloor && body.y <= LEDGE_TOP) return true;
  }
  return false;
}

const attempts: Attempt[] = [];
for (const tile of [79, 80, 81, 82, 83]) {
  for (const right of [0, 10, 20, 30, 40]) {
    for (const second of [6, 12, 18, 22, 26, 32]) {
      for (const dash of [8, 16, 24, 34, 999]) attempts.push({ tile, right, second, dash });
    }
  }
}

describe('saliência de 6 tiles', () => {
  it('é alcançada com o pulo duplo', () => {
    expect(attempts.filter((attempt) => climbs(attempt, ['doubleJump'])).length).toBeGreaterThan(20);
  });

  it(`não é alcançada sem ele em nenhuma de ${attempts.length} tentativas, nem com dash`, () => {
    expect(attempts.filter((attempt) => climbs(attempt, []))).toEqual([]);
  });
});
