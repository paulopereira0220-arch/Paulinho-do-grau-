import { combatConfig, type BlessingId, type SwordId } from '../data';
import { STARTING_ABILITIES, type AbilityId } from '../abilities/abilities';

/** Marca da relíquia da sala secreta. */
export const RELIC_FLAG = 'relicario';
/** A espada do desenho original. */
export const STARTING_SWORD: SwordId = 'shadow';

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
  /** Altares usados, do mais antigo ao mais novo: dizem onde se volta em cada mundo. */
  camps: string[];
  ashes: number;
  dropped: DroppedAshes | null;
  deaths: number;
  /** Inimigos mortos. */
  kills: number;
  coins: number;
  /** Espadas compradas e a que está na mão. */
  swords: string[];
  sword: string;
  /** Bênçãos desta vida e os sinos que já foram tocados. */
  blessings: string[];
  shrines: string[];
  /** Conversas únicas já ouvidas, quantas houve, e quantas mortes a sineira já comentou. */
  heard: string[];
  talks: number;
  toldDeaths: number;
  /** Quem o matou por último. */
  killer: string | null;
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

  /** Salas de teste usam as moedas e as espadas do save, sem mexer nele. */
  carryArsenal({ coins, swords, sword }: Progress): void {
    Object.assign(this.current, { coins, sword, swords: [...swords] });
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

  /** Vida máxima a mais, das relíquias encontradas. */
  get bonusHealth(): number {
    return this.hasFlag(RELIC_FLAG) ? combatConfig.relic.health : 0;
  }

  bless(id: BlessingId, shrine: string | null): void {
    this.addOnce(this.current.blessings, id);
    if (shrine) this.addOnce(this.current.shrines, shrine);
  }

  /** A sineira contou uma história. */
  hear({ id, once, killer }: { id: string; once: boolean; killer: string | null }): void {
    if (once) this.addOnce(this.current.heard, id);
    this.current.talks++;
    if (killer) this.current.toldDeaths = this.current.deaths;
  }

  setAltar(roomId: string): void {
    this.current.altarRoomId = roomId;
    this.current.camps = [...this.current.camps.filter((id) => id !== roomId), roomId];
  }

  /** Chegou a outro mundo: quem morre ali volta para ali. */
  travel(roomId: string): void {
    this.current.altarRoomId = roomId;
    this.enterRoom(roomId, null);
  }

  gainAshes(amount: number): void {
    this.current.ashes += amount;
  }

  countKill(): void {
    this.current.kills++;
  }

  /** As moedas não se perdem ao morrer. */
  gainCoins(amount: number): void {
    this.current.coins += amount;
  }

  ownsSword(id: SwordId): boolean {
    return this.current.swords.includes(id);
  }

  /** Falso se já tem ou se faltam moedas. */
  buySword(id: SwordId, price: number): boolean {
    if (this.ownsSword(id) || this.current.coins < price) return false;
    this.current.coins -= price;
    this.current.swords.push(id);
    return true;
  }

  equipSword(id: SwordId): boolean {
    if (!this.ownsSword(id) || this.current.sword === id) return false;
    this.current.sword = id;
    return true;
  }

  rememberVitals(health: number, flasks: number): void {
    this.current.health = health;
    this.current.flasks = flasks;
  }

  /** Cai em `place` e volta ao último altar, sem as bênçãos. As cinzas da queda anterior, se ninguém pegou, se perdem. */
  die(place: { x: number; y: number }, killer: string | null = null): void {
    const { ashes, roomId, altarRoomId } = this.current;
    this.current.dropped = ashes > 0 ? { roomId, ...place, amount: ashes } : null;
    this.current.ashes = 0;
    this.current.deaths++;
    this.current.killer = killer;
    // Os sinos voltam a tocar: ninguém enfrenta o chefe sem bênção.
    this.current.blessings = [];
    this.current.shrines = [];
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
      camps: [],
      ashes: 0,
      dropped: null,
      deaths: 0,
      kills: 0,
      coins: 0,
      swords: [STARTING_SWORD],
      sword: STARTING_SWORD,
      blessings: [],
      shrines: [],
      heard: [],
      talks: 0,
      toldDeaths: 0,
      killer: null,
      health: null,
      flasks: null,
    };
  }
}
