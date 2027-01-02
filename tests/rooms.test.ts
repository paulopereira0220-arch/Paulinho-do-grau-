import { describe, expect, it } from 'vitest';
import { fiendConfigs, playerConfig, type FiendKind } from '../src/data';
import { EventBus } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { RoomRouter } from '../src/services/RoomRouter';
import { isSolid, isSolidAt, parseRoom, TILE_SIZE } from '../src/world/roomData';
import { rooms, START_ROOM_ID } from '../src/world/roomRegistry';

const all = [...rooms.values()];
const files = import.meta.glob('../src/world/rooms/*.json');

describe('salas', () => {
  it('todos os arquivos carregam, com IDs únicos, e a sala inicial existe', () => {
    expect(rooms.size).toBe(Object.keys(files).length);
    expect(rooms.has(START_ROOM_ID)).toBe(true);
  });

  describe.each(all.map((room) => [room.id, room] as const))('%s', (_id, room) => {
    it('toda porta leva a uma porta existente, que leva de volta', () => {
      for (const door of room.doors) {
        const target = rooms.get(door.to.room)?.doors.find(({ id }) => id === door.to.door);
        expect(target, `${room.id}.${door.id}`).toBeDefined();
        expect(target!.to).toEqual({ room: room.id, door: door.id });
      }
    });

    it('o jogador aparece em pé, com espaço, e fora de qualquer porta', () => {
      const tilesTall = Math.ceil(playerConfig.body.height / TILE_SIZE);
      for (const { x, y } of [room.spawn, ...room.doors.map((door) => door.arrive)]) {
        expect(isSolid(room, x, y + 1), `chão em ${x},${y}`).toBe(true);
        for (let i = 0; i < tilesTall; i++) expect(isSolid(room, x, y - i), `livre em ${x},${y - i}`).toBe(false);
        for (const { area } of room.doors) {
          const inside = x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
          expect(inside).toBe(false);
        }
      }
    });

    it('os inimigos nascem em pé, fora das paredes', () => {
      const born = room.hordes.flatMap(({ waves }) => waves.flat());
      for (const { x, y } of [...room.enemies, ...born]) {
        expect(isSolid(room, x, y)).toBe(false);
        expect(isSolid(room, x, y + 1)).toBe(true);
      }
    });

    it('os monstros grandes cabem onde nascem', () => {
      for (const { kind, x, y } of room.enemies) {
        if (!(kind in fiendConfigs)) continue;
        const { width, height } = fiendConfigs[kind as FiendKind].body;
        const [middle, floor] = [(x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE];
        for (const at of [middle - width / 2 + 1, middle + width / 2 - 1])
          for (let up = 1; up < height; up += 8)
            expect(isSolidAt(room, at, floor - up), `${kind} em ${x},${y}`).toBe(false);
      }
    });

    it('as bordas são fechadas, menos nas portas', () => {
      const width = room.tiles[0]!.length;
      const height = room.tiles.length;
      const isDoor = (x: number, y: number) =>
        room.doors.some(({ area: a }) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
          if (onEdge) expect(isSolid(room, x, y), `borda em ${x},${y}`).toBe(!isDoor(x, y));
        }
      }
    });
  });

  it('o RoomRouter leva o jogador para o lado certo da porta', () => {
    const bus = new EventBus();
    const router = new RoomRouter(rooms, new GameState('T1'), bus);
    bus.emit('room:change', { roomId: 'T2', doorId: 'west' });
    expect(router.currentEntry()).toMatchObject({ room: { id: 'T2' }, x: 3.5 * TILE_SIZE, y: 18 * TILE_SIZE });
  });

  it('recusa sala com linha torta ou tile desconhecido', () => {
    const base = {
      id: 'X',
      name: 'X',
      world: null,
      theme: 'crypt',
      map: null,
      props: [],
      hints: [],
      spawn: { x: 0, y: 0 },
      doors: [],
      enemies: [],
      lends: [],
      hordes: [],
    };
    expect(() => parseRoom({ ...base, tiles: ['##', '#'] }, 'X')).toThrow('linha 1');
    expect(() => parseRoom({ ...base, tiles: ['#?'] }, 'X')).toThrow('"?"');
  });
});
