import { describe, expect, it } from 'vitest';
import { rooms } from '../src/world/roomRegistry';
import { isSolid, TILE_SIZE } from '../src/world/roomData';
import { planAmbience } from '../src/world/scenery/ambiencePlan';

describe('cenário vivo', () => {
  it.each([...rooms.values()].map((room) => [room.id, room] as const))('%s tem enfeites no lugar certo', (_, room) => {
    const spots = planAmbience(room);
    expect(spots.length).toBeGreaterThan(5);
    expect(planAmbience(room)).toEqual(spots);
    for (const { x, y, floor } of spots) {
      const column = Math.floor(x / TILE_SIZE);
      expect(isSolid(room, column, floor / TILE_SIZE)).toBe(true);
      expect(isSolid(room, column, Math.floor((y - 1) / TILE_SIZE)) && y === floor).toBe(false);
      // Nada na frente de uma porta.
      for (const { area } of room.doors) {
        const inside = column >= area.x && column < area.x + area.w && y > area.y * TILE_SIZE;
        expect(inside && y <= (area.y + area.h) * TILE_SIZE).toBe(false);
      }
    }
  });
});
