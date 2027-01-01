import { TILE_SIZE, tileToWorld, type DoorData, type RoomData } from '../world/roomData';
import type { EventBus } from './EventBus';
import type { GameState } from './GameState';

export interface Entry {
  room: RoomData;
  /** Posição dos pés do jogador, em pixels. */
  x: number;
  y: number;
}

/** Sabe onde cada porta leva e em que sala o jogador está. */
export class RoomRouter {
  /** Onde o jogador está na sala, em pixels. Usado pelo mapa. */
  position = { x: 0, y: 0 };

  constructor(
    private readonly rooms: ReadonlyMap<string, RoomData>,
    private readonly state: GameState,
    bus: EventBus,
  ) {
    bus.on('room:change', ({ roomId, doorId }) => state.enterRoom(roomId, doorId));
  }

  has(roomId: string): boolean {
    return this.rooms.has(roomId);
  }

  nameOf(roomId: string): string | null {
    return this.rooms.get(roomId)?.name ?? null;
  }

  worldOf(roomId: string): string | null {
    return this.rooms.get(roomId)?.world ?? null;
  }

  get roomIds(): string[] {
    return [...this.rooms.keys()];
  }

  get all(): readonly RoomData[] {
    return [...this.rooms.values()];
  }

  /** Sala e posição atuais, conforme o progresso. */
  currentEntry(): Entry {
    const { roomId, doorId } = this.state.progress;
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`A sala "${roomId}" não existe`);
    const arrival = room.doors.find((door) => door.id === doorId)?.arrive ?? room.spawn;
    return { room, ...tileToWorld(arrival) };
  }

  /** Porta que contém o ponto (em pixels), ou null. */
  doorAt(room: RoomData, x: number, y: number): DoorData | null {
    return (
      room.doors.find(({ area, gate }) => {
        // Passagens trancadas ficam no meio da sala e só se abrem com "Usar".
        if (gate) return false;
        const left = area.x * TILE_SIZE;
        const top = area.y * TILE_SIZE;
        return x >= left && x < left + area.w * TILE_SIZE && y >= top && y < top + area.h * TILE_SIZE;
      }) ?? null
    );
  }
}
