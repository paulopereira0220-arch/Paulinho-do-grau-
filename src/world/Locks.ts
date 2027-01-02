import type { EventBus } from '../services/EventBus';
import type { GameState } from '../services/GameState';
import { tileToWorld, type DoorData, type EnemyKind, type RoomData } from './roomData';

interface Spot {
  x: number;
  y: number;
}

/** Chefes: com um deles vivo na sala, ninguém sai. */
const BOSSES: readonly EnemyKind[] = ['bellRinger', 'widow', 'beelzebub', 'beelzebubFly'];
/** Boneco de treino não prende ninguém. */
const DUMMIES: readonly EnemyKind[] = ['trainingDummy', 'trainingDummyArmed'];
/** Perto da grade aparece o aviso; só longe dela ele pode aparecer de novo. */
const NEAR = { x: 44, y: 70 };
const FAR = 140;
/** Diferença de altura em que "acima" ajuda mais do que "à esquerda". */
const OTHER_FLOOR = 90;

/** Marca de sala já vencida: o caminho fica aberto para sempre. */
export const clearedFlag = (roomId: string): string => `limpa:${roomId}`;

type Flags = Pick<GameState, 'hasFlag'>;

const livingBoss = (room: RoomData, state: Flags) =>
  room.enemies.find(({ kind, once }) => BOSSES.includes(kind) && once !== null && !state.hasFlag(once));

/** A porta está fechada por causa de quem ainda vive na sala? Salas de teste ficam abertas. */
export function isLocked(room: RoomData, door: DoorData, state: Flags): boolean {
  if (room.world === null || door.gate) return false;
  if (livingBoss(room, state)) return true;
  // Para trás sempre dá para voltar.
  if (door.area.x === 0 || state.hasFlag(clearedFlag(room.id))) return false;
  return room.hordes.length > 0 || room.enemies.some(({ kind, once }) => isFoe(kind) && !(once && state.hasFlag(once)));
}

export const isFoe = (kind: EnemyKind): boolean => !DUMMIES.includes(kind);

/** Grades da sala: o caminho em frente só abre sem monstros nem hordas, e a sala do chefe só abre com ele morto. */
export class Locks {
  private closed: DoorData[];
  private readonly hasBoss: boolean;
  private warned = false;
  /** Hordas que faltavam no passo anterior. */
  private hordes = 0;

  constructor(
    private readonly room: RoomData,
    private readonly state: GameState,
    private readonly bus: EventBus,
  ) {
    this.closed = room.doors.filter((door) => isLocked(room, door, state));
    this.hasBoss = livingBoss(room, state) !== undefined;
  }

  isClosed(door: DoorData): boolean {
    return this.closed.includes(door);
  }

  /** Ao entrar na sala do chefe, as grades caem atrás do Paulinho. */
  announce(): void {
    if (this.hasBoss) this.bus.emit('doors:closed');
  }

  /** O recado vem depois, para não tapar o nome da sala. */
  explain(): void {
    if (!this.hasBoss || this.closed.length === 0) return;
    this.bus.emit('notice', { text: 'As grades caíram! Só sai daqui quem vencer' });
  }

  /** `foes` são os monstros de pé; `hordes`, quantas hordas ainda não foram vencidas. */
  update(player: Spot, foes: readonly Spot[], hordes: number): void {
    if (this.closed.length === 0) return;
    const afterHorde = this.hordes > hordes;
    this.hordes = hordes;
    if (this.hasBoss ? !livingBoss(this.room, this.state) : foes.length === 0 && hordes === 0)
      return this.open(afterHorde);
    // Na luta com o chefe, o aviso da entrada já disse tudo.
    if (!this.hasBoss) this.warn(player, foes);
  }

  private open(afterHorde: boolean): void {
    this.closed = [];
    this.bus.emit('doors:opened');
    if (this.hasBoss) return;
    this.state.setFlag(clearedFlag(this.room.id));
    // O prêmio da horda sai no mesmo instante: um recado só conta os dois.
    const text = afterHorde
      ? 'Horda vencida! Mais um frasco, e o caminho se abriu'
      : 'Ninguém de pé. O caminho se abriu!';
    this.bus.emit('notice', { text });
    this.bus.emit('save:request');
  }

  private warn({ x, y }: Spot, foes: readonly Spot[]): void {
    const gaps = this.closed.map(({ arrive }) => {
      const spot = tileToWorld(arrive);
      return Math.abs(spot.y - y) < NEAR.y ? Math.abs(spot.x - x) : Infinity;
    });
    const gap = Math.min(...gaps);
    if (gap > FAR) this.warned = false;
    if (gap > NEAR.x || this.warned) return;
    this.warned = true;
    this.bus.emit('notice', { text: this.whoIsLeft({ x, y }, foes) });
  }

  private whoIsLeft({ x, y }: Spot, foes: readonly Spot[]): string {
    const nearest = [...foes].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!nearest) return 'Fechado! Uma horda ainda espera lá atrás';
    const [dx, dy] = [nearest.x - x, nearest.y - y];
    const where = Math.abs(dy) > OTHER_FLOOR ? (dy < 0 ? 'acima' : 'abaixo') : dx < 0 ? 'à esquerda' : 'à direita';
    return foes.length === 1
      ? `Fechado! Falta 1 monstro, ${where}`
      : `Fechado! Faltam ${foes.length} monstros, ${where}`;
  }
}
