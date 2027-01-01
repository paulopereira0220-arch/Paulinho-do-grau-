import type { AbilityId } from '../abilities/abilities';

/** Progresso do jogador: tudo o que precisa sobreviver quando o jogo fecha. */
export interface Progress {
  roomId: string;
  /** Porta por onde entrou; null = ponto inicial da sala. */
  doorId: string | null;
  visitedRooms: string[];
  /** Habilidades permanentes. */
  abilities: string[];
  /** Atalhos abertos, segredos encontrados e chefes derrotados. */
  flags: string[];
}

export class GameState {
  /** Ligado só pelo menu de debug; nunca vai para o save. */
  debugAllAbilities = false;
  private current: Progress;

  constructor(private readonly startRoomId: string) {
    this.current = this.fresh();
  }

  get progress(): Readonly<Progress> {
    return this.current;
  }

  reset(): void {
    this.current = this.fresh();
  }

  restore(progress: Progress): void {
    this.current = structuredClone(progress);
  }

  enterRoom(roomId: string, doorId: string | null): void {
    this.current.roomId = roomId;
    this.current.doorId = doorId;
    this.addOnce(this.current.visitedRooms, roomId);
  }

  hasAbility(id: AbilityId): boolean {
    return this.debugAllAbilities || this.current.abilities.includes(id);
  }

  unlockAbility(id: AbilityId): void {
    this.addOnce(this.current.abilities, id);
  }

  setFlag(id: string): void {
    this.addOnce(this.current.flags, id);
  }

  private addOnce(target: string[], id: string): void {
    if (!target.includes(id)) target.push(id);
  }

  private fresh(): Progress {
    return { roomId: this.startRoomId, doorId: null, visitedRooms: [], abilities: [], flags: [] };
  }
}
