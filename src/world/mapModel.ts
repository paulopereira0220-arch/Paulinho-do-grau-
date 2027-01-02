import type { GameState } from '../services/GameState';
import { isLocked } from './Locks';
import { TILE_SIZE, type DoorData, type RoomData } from './roomData';

/** Uma tela do jogo, em tiles. É a unidade do mapa. */
const SCREEN = { width: 40, height: 22 };

interface Spot {
  x: number;
  y: number;
}

export interface MapModel {
  rooms: (Spot & { id: string; name: string; width: number; height: number; current: boolean })[];
  /** Saídas das salas visitadas. */
  exits: Spot[];
  /** Atalhos abertos, entre duas passagens. */
  shortcuts: { from: Spot; to: Spot }[];
  altars: Spot[];
  /** Passagens já vistas que ainda não dá para atravessar. */
  blocked: Spot[];
  player: Spot | null;
}

/** Monta o mapa só com o que já foi visitado. Posições em telas. */
export function buildMap(
  rooms: readonly RoomData[],
  state: Pick<GameState, 'progress' | 'hasAbility' | 'hasFlag'>,
  position: Spot,
): MapModel {
  const { visitedRooms, roomId } = state.progress;
  const model: MapModel = { rooms: [], exits: [], shortcuts: [], altars: [], blocked: [], player: null };
  // Cada mundo tem o seu mapa.
  const world = rooms.find(({ id }) => id === roomId)?.world ?? null;
  const visited = rooms.filter(
    (room) => room.map && visitedRooms.includes(room.id) && (world === null || room.world === world),
  );
  const spot = (room: RoomData, tileX: number, tileY: number): Spot => ({
    x: room.map!.x + tileX / SCREEN.width,
    y: room.map!.y + tileY / SCREEN.height,
  });
  const middle = (room: RoomData, { area }: DoorData): Spot => spot(room, area.x + area.w / 2, area.y + area.h / 2);
  for (const room of visited) {
    model.rooms.push({
      ...spot(room, 0, 0),
      id: room.id,
      name: room.name,
      width: room.tiles[0]!.length / SCREEN.width,
      height: room.tiles.length / SCREEN.height,
      current: room.id === roomId,
    });
    for (const door of room.doors) {
      const closed =
        isLocked(room, door, state) ||
        (door.seal !== null && !state.hasFlag(door.seal)) ||
        (door.gate !== null && !state.hasFlag(door.gate)) ||
        (door.needs !== null && !state.hasAbility(door.needs));
      if (closed) model.blocked.push(middle(room, door));
      else if (!door.gate) model.exits.push(middle(room, door));
      else if (room.id < door.to.room) {
        // Cada atalho aparece nas duas salas; desenha uma vez só.
        const other = visited.find(({ id }) => id === door.to.room);
        const end = other?.doors.find(({ id }) => id === door.to.door);
        if (other && end) model.shortcuts.push({ from: middle(room, door), to: middle(other, end) });
      }
    }
    for (const prop of room.props) if (prop.kind === 'altar') model.altars.push(spot(room, prop.x + 0.5, prop.y));
    if (room.id === roomId) model.player = spot(room, position.x / TILE_SIZE, position.y / TILE_SIZE - 1);
  }
  return model;
}
