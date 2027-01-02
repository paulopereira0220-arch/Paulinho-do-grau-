import { ABILITIES } from '../abilities/abilities';
import { bool, DataError, list, nullable, num, obj, oneOf, str, type Parsed } from '../data/schema';

export const TILE_SIZE = 16;
/** Desenho de cada sala: um caractere por tile. Espinhos ferem (na caverna do Inferno eles são lava); água é só enfeite. */
export const TILE_CHARS = { empty: '.', solid: '#', spikes: '^', water: '~' } as const;

export const ENEMY_KINDS = [
  'trainingDummy',
  'trainingDummyArmed',
  'imp',
  'impFlying',
  'shieldBearer',
  'bellRinger',
  'butcher',
  'hound',
  'bones',
  'worm',
  'werewolf',
  'bat',
  'minotaur',
  'widow',
  'beelzebub',
  'beelzebubFly',
] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export const ROOM_THEMES = [
  'graveyard',
  'crypt',
  'frost',
  'blood',
  'swamp',
  'waxcave',
  'titans',
  'terrace',
  'belfry',
  'fountain',
  'gate',
  'lava',
  'throne',
] as const;
export type RoomTheme = (typeof ROOM_THEMES)[number];
/** Ambientes do Vale do Enxofre: floresta, caverna de cera e pântano dos gigantes. Desenhos em vale/. */
export const VALE_THEMES = ['swamp', 'waxcave', 'titans'] as const satisfies readonly RoomTheme[];
export type ValeTheme = (typeof VALE_THEMES)[number];
export const isValeTheme = (theme: RoomTheme): theme is ValeTheme =>
  (VALE_THEMES as readonly RoomTheme[]).includes(theme);
/** Ambientes do Vômito do Belzebu: adro, campanário e salão da fonte. Desenhos em vomit/. */
export const VOMIT_THEMES = ['terrace', 'belfry', 'fountain'] as const satisfies readonly RoomTheme[];
export type VomitTheme = (typeof VOMIT_THEMES)[number];
export const isVomitTheme = (theme: RoomTheme): theme is VomitTheme =>
  (VOMIT_THEMES as readonly RoomTheme[]).includes(theme);
/** Ambientes do Inferno Absoluto: portão das caveiras, caverna de lava e salão do trono. Desenhos em inferno/. */
export const INFERNO_THEMES = ['gate', 'lava', 'throne'] as const satisfies readonly RoomTheme[];
export type InfernoTheme = (typeof INFERNO_THEMES)[number];
export const isInfernoTheme = (theme: RoomTheme): theme is InfernoTheme =>
  (INFERNO_THEMES as readonly RoomTheme[]).includes(theme);
/** Ambientes com pedra e fundo pintados em folhas grandes. */
export const isPaintedTheme = (theme: RoomTheme): boolean =>
  isValeTheme(theme) || isVomitTheme(theme) || isInfernoTheme(theme);
/** Ambientes a céu aberto: o alto da sala é o céu, e há corvos e silhuetas na frente. */
export const isOutdoors = (theme: RoomTheme): boolean =>
  theme === 'graveyard' || theme === 'swamp' || theme === 'titans' || theme === 'terrace';
/** Altar, alavanca, portal, sineira, sino da bênção e relíquia se usam; o resto é enfeite. */
export const PROP_KINDS = [
  'altar',
  'lever',
  'portal',
  'oldRinger',
  'shrine',
  'relic',
  'statue',
  'candles',
  'skulls',
  'cocoon',
  'web',
  'eggs',
  'fountain',
  'throne',
] as const;
export type PropKind = (typeof PROP_KINDS)[number];

const point = obj({ x: num(0), y: num(0) });
const doorSchema = obj({
  id: str(),
  area: obj({ x: num(0), y: num(0), w: num(1), h: num(1) }),
  arrive: point,
  to: obj({ room: str(), door: str() }),
  /** Marca que destranca a passagem. Ela fica no meio da sala e se abre com "Usar". null = porta comum, na borda. */
  gate: nullable(str()),
  /** Marca que quebra o selo de uma porta da borda: sem ela, grades fecham a saída. */
  seal: nullable(str()),
  /** Habilidade necessária para alcançar, mostrada no mapa. */
  needs: nullable(oneOf(ABILITIES)),
});
/** `once`: marca gravada na morte; com ela, o inimigo não volta. */
const enemySchema = obj({
  kind: oneOf(ENEMY_KINDS),
  x: num(0),
  y: num(0),
  once: nullable(str()),
});
const propSchema = obj({
  kind: oneOf(PROP_KINDS),
  x: num(0),
  y: num(0),
  /** Marca que a alavanca, o portal ou a relíquia liga. */
  flag: nullable(str()),
  /** Marca que precisa existir antes de usar. O portal só aparece com ela. */
  needs: nullable(str()),
});
/** Emboscada: ao pisar na área, as ondas saem do chão, uma depois da outra. */
const hordeSchema = obj({
  /** Volta quando se entra de novo na sala, mesmo já vencida? */
  again: bool(),
  area: obj({ x: num(0), y: num(0), w: num(1), h: num(1) }),
  waves: list(list(obj({ kind: oneOf(ENEMY_KINDS), x: num(0), y: num(0) }))),
});
const roomSchema = obj({
  id: str(),
  name: str(),
  /** Mundo a que pertence (worlds.json). null = sala de teste. */
  world: nullable(str()),
  theme: oneOf(ROOM_THEMES),
  /** Canto no mapa, em telas. null = sala de teste, fora do mapa. */
  map: nullable(obj({ x: num(-50, 50), y: num(-50, 50) })),
  spawn: point,
  doors: list(doorSchema),
  enemies: list(enemySchema),
  hordes: list(hordeSchema),
  props: list(propSchema),
  /** Dicas que aparecem ao passar pela faixa de tiles. */
  hints: list(obj({ x: num(0), w: num(1), text: str() })),
  /** Habilidades emprestadas só dentro desta sala, para treinar antes de desbloquear. */
  lends: list(oneOf(ABILITIES)),
  tiles: list(str()),
});

export type RoomData = Parsed<typeof roomSchema>;
export type HordeData = Parsed<typeof hordeSchema>;
export type HordeEnemy = HordeData['waves'][number][number];
export type PropData = Parsed<typeof propSchema>;
export type DoorData = Parsed<typeof doorSchema>;

export function parseRoom(raw: unknown, source: string): RoomData {
  const room = roomSchema(raw, source);
  const width = room.tiles[0]?.length ?? 0;
  const known: string[] = Object.values(TILE_CHARS);
  room.tiles.forEach((row, y) => {
    if (row.length !== width) throw new DataError(`${source}: a linha ${y} tem ${row.length} tiles, esperava ${width}`);
    for (const char of row) if (!known.includes(char)) throw new DataError(`${source}: tile desconhecido "${char}"`);
  });
  return room;
}

export function isSolid(room: RoomData, x: number, y: number): boolean {
  return room.tiles[y]?.[x] === TILE_CHARS.solid;
}

export function isSpikeAt(room: RoomData, x: number, y: number): boolean {
  return room.tiles[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)] === TILE_CHARS.spikes;
}

/** O mesmo, a partir de um ponto em pixels. Fora da sala conta como parede, para ninguém sair pela porta. */
export function isSolidAt(room: RoomData, x: number, y: number): boolean {
  const tx = Math.floor(x / TILE_SIZE);
  return tx < 0 || tx >= (room.tiles[0]?.length ?? 0) || isSolid(room, tx, Math.floor(y / TILE_SIZE));
}

/** Converte um tile na posição dos pés de quem está parado nele. */
export function tileToWorld({ x, y }: { x: number; y: number }): { x: number; y: number } {
  return { x: (x + 0.5) * TILE_SIZE, y: (y + 1) * TILE_SIZE };
}

export function roomPixelSize(room: RoomData): { width: number; height: number } {
  return { width: (room.tiles[0]?.length ?? 0) * TILE_SIZE, height: room.tiles.length * TILE_SIZE };
}
