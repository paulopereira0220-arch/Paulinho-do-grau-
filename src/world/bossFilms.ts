import type { FilmId } from '../services/EventBus';
import type { EnemyKind, RoomData } from './roomData';

/** O filme de cada chefe. */
export const BOSS_FILMS = {
  bellRinger: 'hornedDemon',
  widow: 'widow',
  beelzebub: 'metamorphosis',
} as const satisfies Partial<Record<EnemyKind, FilmId>>;

/** Filmes dos chefes vivos desta sala e das vizinhas: baixados uma sala antes, não atrasam a luta. */
export function filmsNear(
  room: RoomData,
  rooms: ReadonlyMap<string, RoomData>,
  hasFlag: (flag: string) => boolean,
): FilmId[] {
  const near = [room, ...room.doors.map(({ to }) => rooms.get(to.room)).filter((each) => each !== undefined)];
  const living = near.flatMap(({ enemies }) => enemies).filter(({ once }) => !once || !hasFlag(once));
  const films: Partial<Record<EnemyKind, FilmId>> = BOSS_FILMS;
  return [...new Set(living.map(({ kind }) => films[kind]).filter((film) => film !== undefined))];
}
