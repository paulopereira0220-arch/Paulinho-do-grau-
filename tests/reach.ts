import type { AbilityId } from '../src/abilities/abilities';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import type { Action } from '../src/input/actions';
import { isSpikeAt, TILE_SIZE, tileToWorld, type RoomData } from '../src/world/roomData';
import { createPlayer, RoomBody } from './helpers';

interface Move {
  /** Passo em que cada comando é apertado, e quando é solto. */
  presses: readonly (readonly [step: number, action: Action, until: number])[];
}

const END = 200;
/** Jeitos de sair de um lugar. Poucos, mas do tipo que uma pessoa faz sem treino. */
function movesFor(abilities: readonly AbilityId[]): Move[] {
  const moves: Move[] = [];
  for (const side of ['left', 'right'] as const) {
    moves.push({ presses: [[1, side, 12]] });
    for (const go of [1, 10, 20]) {
      for (const stop of [24, 34, END]) {
        const jump = [1, 'jump', 60] as const;
        moves.push({ presses: [jump, [go, side, stop]] });
        moves.push({ presses: [jump, [go, side, END], [go + 14, 'dash', go + 20]] });
        if (!abilities.includes('doubleJump')) continue;
        for (const second of [16, 24]) {
          moves.push({
            presses: [
              [1, 'jump', second - 2],
              [second, 'jump', 90],
              [go, side, stop === END ? END : stop + 24],
            ],
          });
          moves.push({
            presses: [
              [1, 'jump', second - 2],
              [second, 'jump', 90],
              [second + 14, side, END],
              [second + 20, 'dash', second + 26],
            ],
          });
        }
      }
    }
  }
  return moves;
}

const nodeOf = (x: number, y: number) => `${Math.floor(x / TILE_SIZE)},${Math.round(y / TILE_SIZE) - 1}`;

/** Faz um movimento com a física de verdade e devolve os tiles onde ele pisou. Espinhos anulam a tentativa. */
function perform(room: RoomData, from: string, { presses }: Move, abilities: readonly AbilityId[]): string[] {
  const [tx, ty] = from.split(',').map(Number) as [number, number];
  const start = tileToWorld({ x: tx, y: ty });
  const body = new RoomBody(room, start.x, start.y);
  const { input, player } = createPlayer(body, abilities);
  body.onFloor = true;
  const landed = new Set<string>();
  const width = room.tiles[0]!.length * TILE_SIZE;
  for (let step = 0; step < 130; step++) {
    for (const [at, action, until] of presses) {
      if (step === at) input.press(action, `${action}${at}`);
      if (step === until) input.release(action, `${action}${at}`);
    }
    input.tick(STEP_SECONDS);
    player.fixedUpdate(STEP_SECONDS);
    body.step();
    if (isSpikeAt(room, body.x, body.y - 2) || body.x < TILE_SIZE || body.x >= width - TILE_SIZE) break;
    if (body.onFloor && step > 1) {
      landed.add(nodeOf(body.x, body.y));
      if (step > 20 && landed.size > 2) break;
    }
  }
  return [...landed];
}

const known = new Map<string, string[]>();

/** Para onde dá para ir a partir de cada lugar alcançado. */
export function explore(room: RoomData, from: { x: number; y: number }, abilities: readonly AbilityId[]) {
  const edges = new Map<string, string[]>();
  const moves = movesFor(abilities);
  const queue = [`${from.x},${from.y}`];
  while (queue.length) {
    const node = queue.pop()!;
    if (edges.has(node)) continue;
    // O que sai de cada lugar não depende de onde se entrou na sala: calcula uma vez só.
    const key = `${room.id}|${abilities.join()}|${node}`;
    const next = known.get(key) ?? [...new Set(moves.flatMap((move) => perform(room, node, move, abilities)))];
    known.set(key, next);
    edges.set(node, next);
    queue.push(...next);
  }
  return edges;
}

/** Lugares de onde se chega a um dos alvos. */
export function canReach(edges: Map<string, string[]>, targets: readonly string[]): Set<string> {
  const good = new Set(targets.filter((target) => edges.has(target)));
  for (let grew = true; grew;) {
    grew = false;
    for (const [node, next] of edges) {
      if (good.has(node) || !next.some((other) => good.has(other))) continue;
      good.add(node);
      grew = true;
    }
  }
  return good;
}
