import type { EnemyKind, RoomData, RoomTheme } from './roomData';

/** Ambientes e monstros que podem aparecer sem trocar de mundo. */
export interface Cast {
  themes: ReadonlySet<RoomTheme>;
  kinds: ReadonlySet<EnemyKind>;
}

/** O elenco do mundo desta sala. Sala de teste, que não é de mundo nenhum, só tem o dela. */
export function castOf(room: RoomData, all: Iterable<RoomData>): Cast {
  const world = room.world === null ? [room] : [...all].filter((each) => each.world === room.world);
  const kinds = new Set(
    world.flatMap(({ enemies, hordes }) =>
      [...enemies, ...hordes.flatMap(({ waves }) => waves.flat())].map(({ kind }) => kind),
    ),
  );
  // As duas formas do Belzebu usam a mesma folha de desenhos.
  if (kinds.delete('beelzebubFly')) kinds.add('beelzebub');
  return {
    themes: new Set(world.map(({ theme }) => theme)),
    kinds,
  };
}
