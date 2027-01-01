import { STARTING_ABILITIES, type AbilityId } from '../abilities/abilities';

/** Cinzas que ficaram onde o Paulinho caiu. */
export interface DroppedAshes {
  roomId: string;
  x: number;
  y: number;
  amount: number;
}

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
  /** Para onde se volta ao morrer. */
  altarRoomId: string;
  ashes: number;
  dropped: DroppedAshes | null;
  deaths: number;
  /** null = cheio. */
  health: number | null;
  flasks: number | null;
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

  hasFlag(id: string): boolean {
    return this.current.flags.includes(id);
  }

  setFlag(id: string): void {
    this.addOnce(this.current.flags, id);
  }

  setAltar(roomId: string): void {
    this.current.altarRoomId = roomId;
  }

  gainAshes(amount: number): void {
    this.current.ashes += amount;
  }

  rememberVitals(health: number, flasks: number): void {
    this.current.health = health;
    this.current.flasks = flasks;
  }

  /** Cai em `place` e volta ao último altar. As cinzas da queda anterior, se ninguém pegou, se perdem. */
  die(place: { x: number; y: number }): void {
    const { ashes, roomId, altarRoomId } = this.current;
    this.current.dropped = ashes > 0 ? { roomId, ...place, amount: ashes } : null;
    this.current.ashes = 0;
    this.current.deaths++;
    this.enterRoom(altarRoomId, null);
  }

  /** Devolve quantas cinzas foram recuperadas. */
  recoverAshes(): number {
    const amount = this.current.dropped?.amount ?? 0;
    this.current.dropped = null;
    this.gainAshes(amount);
    return amount;
  }

  private addOnce(target: string[], id: string): void {
    if (!target.includes(id)) target.push(id);
  }

  private fresh(): Progress {
    return {
      roomId: this.startRoomId,
      doorId: null,
      visitedRooms: [],
      abilities: [...STARTING_ABILITIES],
      flags: [],
      altarRoomId: this.startRoomId,
      ashes: 0,
      dropped: null,
      deaths: 0,
      health: null,
      flasks: null,
    };
  }
}
