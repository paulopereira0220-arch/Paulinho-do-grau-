import { describe, expect, it } from 'vitest';
import { bellRingerConfig, widowConfig } from '../src/data';
import { BellRinger } from '../src/enemies/bell-ringer/BellRinger';
import type { EnemyParts } from '../src/enemies/Enemy';
import { Widow } from '../src/enemies/widow/Widow';
import { filmsNear, portalFilm } from '../src/world/bossFilms';
import { rooms } from '../src/world/roomRegistry';
import { worldFlag } from '../src/world/worlds';
import { arena, FLOOR } from './arena';

const BOSSES = {
  'Demônio de Chifres': {
    film: 'hornedDemon',
    distance: bellRingerConfig.dormant!.distance,
    create: (parts: EnemyParts) => new BellRinger(bellRingerConfig, parts),
  },
  'Viúva do Enxofre': {
    film: 'widow',
    distance: widowConfig.dormant!.distance,
    create: (parts: EnemyParts) => new Widow(widowConfig, parts),
  },
};
const blow = { amount: 30, posture: 5, critical: false, strength: 'light', direction: 1 } as const;

describe.each(Object.entries(BOSSES))('entrada: %s', (_name, { film, distance, create }) => {
  const meet = (gap: number) => {
    let boss!: BellRinger | Widow;
    const fight = arena((parts) => [(boss = create({ ...parts, x: 200 + gap, y: FLOOR }))]);
    const films: string[] = [];
    fight.bus.on('film:play', (event) => films.push(event.film));
    return { ...fight, boss, films };
  };

  it('espera parado e sem barra até o Paulinho chegar perto', () => {
    const { boss, films, step, vitals } = meet(distance + 60);
    const { x } = boss;
    step(60 * 8);
    expect(boss.state).toBe('dormant');
    expect(boss.isAsleep).toBe(true);
    expect(boss.x).toBe(x);
    expect(films).toEqual([]);
    expect(vitals.health.current).toBe(vitals.health.max);
  });

  it('de perto passa o filme uma vez, e a luta começa logo em seguida', () => {
    const { boss, films, until, step, vitals } = meet(distance - 20);
    until(() => films.length > 0, 1);
    expect(films).toEqual([film]);
    expect(boss.isAsleep).toBe(true);
    expect(until(() => !boss.isAsleep, 3)).toBeLessThan(1.5);
    until(() => vitals.health.current < vitals.health.max, 12);
    step(60);
    expect(films).toEqual([film]);
  });

  it('golpe de longe o acorda, mas não o fere antes da luta', () => {
    const { boss, films, until } = meet(distance + 60);
    expect(boss.takeHit(blow)).toBe('blocked');
    expect(boss.health.current).toBe(boss.health.max);
    until(() => films.length > 0, 1);
    until(() => !boss.isAsleep, 3);
    expect(boss.takeHit(blow)).toBe('damaged');
  });
});

describe('filmes baixados antes da hora', () => {
  const near = (id: string, flags: string[] = []) => filmsNear(rooms.get(id)!, rooms, (flag) => flags.includes(flag));
  it('uma sala antes de cada chefe', () => {
    expect(near('S5')).toEqual(['hornedDemon']);
    expect(near('S6')).toEqual(['hornedDemon']);
    expect(near('V8')).toEqual(['widow']);
    expect(near('B7')).toEqual(['metamorphosis']);
    expect(near('S1')).toEqual([]);
  });
  it('na sala do Belzebu também vem o filme do portal, mesmo com ele vencido', () => {
    expect(near('B8')).toEqual(['metamorphosis', 'absoluteHell']);
    expect(near('B8', ['belzebu-derrotado'])).toEqual(['absoluteHell']);
    expect(portalFilm(worldFlag('vomit'))).toBe('absoluteHell');
    expect(portalFilm(worldFlag('blood'))).toBeNull();
  });
  it('chefe vencido não gasta internet', () => expect(near('S6', ['demonio-derrotado'])).toEqual([]));
});
