import { expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { tileToWorld } from '../src/world/roomData';
import { rooms } from '../src/world/roomRegistry';
import { createPlayer, RoomBody } from './helpers';

/** Alguém no celular: segura para a direita, toca duas vezes em Pular e não solta com precisão. */
function climbs(tile: number, firstHold: number, second: number, secondHold: number): boolean | null {
  const start = tileToWorld({ x: tile, y: 17 });
  const body = new RoomBody(rooms.get('T1')!, start.x, start.y);
  const { bus, input, player } = createPlayer(body, ['doubleJump']);
  let doubled = false;
  let under = false;
  bus.on('player:jumped', ({ double }) => (doubled ||= double));
  for (let i = 0; i < 120; i++) {
    if (i === 3) input.press('right', 'd');
    if (i === 4) input.press('jump', 'a');
    if (i === 4 + firstHold) input.release('jump', 'a');
    // Correu para baixo da plataforma (tile 84) antes do segundo toque: a pedra segura, e está certo.
    if (i === 4 + second + 4) under = body.x > 84 * 16 - 7 && body.y > 14 * 16;
    if (i === 4 + second) input.press('jump', 'b');
    if (i === 4 + second + secondHold) input.release('jump', 'b');
    input.tick(STEP_SECONDS);
    player.fixedUpdate(STEP_SECONDS);
    body.step();
    if (body.onFloor && body.y <= 12 * 16) return true;
  }
  // Tocou de novo só depois de voltar ao chão: foi outro pulo simples, não conta.
  return doubled && !under ? false : null;
}

it('dois toques no botão bastam para subir na saliência de 6 tiles, sem precisar de mira', () => {
  let tries = 0;
  let wins = 0;
  for (const tile of [79, 80, 81, 82])
    for (const firstHold of [3, 6, 12])
      for (const second of [6, 10, 14, 18, 24, 30])
        for (const secondHold of [3, 6, 14]) {
          if (second <= firstHold) continue;
          const result = climbs(tile, firstHold, second, secondHold);
          if (result !== null) tries++;
          if (result) wins++;
        }
  expect(tries).toBeGreaterThan(100);
  expect(wins / tries).toBeGreaterThan(0.95);
});
