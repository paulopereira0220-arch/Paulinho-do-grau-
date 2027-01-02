import type { FilmId } from '../services/EventBus';
import type { EnemyKind, RoomData } from './roomData';
import { worldFlag } from './worlds';

/** O filme de cada chefe. */
export const BOSS_FILMS = {
  bellRinger: 'hornedDemon',
  widow: 'widow',
  beelzebub: 'metamorphosis',
} as const satisfies Partial<Record<EnemyKind, FilmId>>;

/** O filme que passa ao atravessar o portal de um chefe, antes de as correntes do próximo mundo se quebrarem. */
const PORTAL_FILMS: Record<string, FilmId> = { [worldFlag('vomit')]: 'absoluteHell' };
export const portalFilm = (flag: string): FilmId | null => PORTAL_FILMS[flag] ?? null;

/** Filmes dos chefes vivos desta sala e das vizinhas: baixados uma sala antes, não atrasam a luta. O do portal baixa na sala dele. */
export function filmsNear(
  room: RoomData,
  rooms: ReadonlyMap<string, RoomData>,
  hasFlag: (flag: string) => boolean,
): FilmId[] {
  const near = [room, ...room.doors.map(({ to }) => rooms.get(to.room)).filter((each) => each !== undefined)];
  const living = near.flatMap(({ enemies }) => enemies).filter(({ once }) => !once || !hasFlag(once));
  const films: Partial<Record<EnemyKind, FilmId>> = BOSS_FILMS;
  const gates = room.props.map(({ kind, flag }) => (kind === 'portal' && flag ? portalFilm(flag) : null));
  const wanted = [...living.map(({ kind }) => films[kind]), ...gates];
  return [...new Set(wanted.filter((film) => film !== undefined && film !== null))];
}
