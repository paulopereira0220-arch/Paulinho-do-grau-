import { parseRoom, type RoomData } from './roomData';

export const START_ROOM_ID = 'T3';

// Todo arquivo .json dentro de rooms/ vira uma sala automaticamente.
const files = import.meta.glob<unknown>('./rooms/*.json', { eager: true, import: 'default' });

export const rooms: ReadonlyMap<string, RoomData> = new Map(
  Object.entries(files).map(([path, raw]) => {
    const room = parseRoom(raw, path);
    return [room.id, room];
  }),
);
