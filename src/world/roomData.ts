import { ABILITIES } from '../abilities/abilities';
import { DataError, list, num, obj, oneOf, str, type Parsed } from '../data/schema';

export const TILE_SIZE = 16;
/** Desenho de cada sala: um caractere por tile. */
export const TILE_CHARS = { empty: '.', solid: '#' } as const;

export const ENEMY_KINDS = [
  'trainingDummy',
  'trainingDummyArmed',
  'imp',
  'impFlying',
  'shieldBearer',
  'bellRinger',
] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

const point = obj({ x: num(0), y: num(0) });
const doorSchema = obj({
  id: str(),
  area: obj({ x: num(0), y: num(0), w: num(1), h: num(1) }),
  arrive: point,
  to: obj({ room: str(), door: str() }),
});
const enemySchema = obj({ kind: oneOf(ENEMY_KINDS), x: num(0), y: num(0) });
const roomSchema = obj({
  id: str(),
  name: str(),
  spawn: point,
  doors: list(doorSchema),
  enemies: list(enemySchema),
  /** Habilidades emprestadas só dentro desta sala, para treinar antes de desbloquear. */
  lends: list(oneOf(ABILITIES)),
  tiles: list(str()),
});

export type RoomData = Parsed<typeof roomSchema>;
export type DoorData = Parsed<typeof doorSchema>;

export function parseRoom(raw: unknown, source: string): RoomData {
  const room = roomSchema(raw, source);
  const width = room.tiles[0]?.length ?? 0;
  const known: string[] = Object.values(TILE_CHARS);
  room.tiles.forEach((row, y) => {
    if (row.length !== width) throw new DataError(`${source}: a linha ${y} tem ${row.length} tiles, esperava ${width}`);
    for (const char of row) if (!known.includes(char)) throw new DataError(`${source}: tile desconhecido "${char}"`);
  });
  return room;
}

export function isSolid(room: RoomData, x: number, y: number): boolean {
  return room.tiles[y]?.[x] === TILE_CHARS.solid;
}

/** O mesmo, a partir de um ponto em pixels. Fora da sala conta como parede, para ninguém sair pela porta. */
export function isSolidAt(room: RoomData, x: number, y: number): boolean {
  const tx = Math.floor(x / TILE_SIZE);
  return tx < 0 || tx >= (room.tiles[0]?.length ?? 0) || isSolid(room, tx, Math.floor(y / TILE_SIZE));
}

/** Converte um tile na posição dos pés de quem está parado nele. */
export function tileToWorld({ x, y }: { x: number; y: number }): { x: number; y: number } {
  return { x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE };
}

export function roomPixelSize(room: RoomData): { width: number; height: number } {
  return { width: (room.tiles[0]?.length ?? 0) * TILE_SIZE, height: room.tiles.length * TILE_SIZE };
}
