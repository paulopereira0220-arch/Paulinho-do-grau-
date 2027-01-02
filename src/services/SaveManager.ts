import { blessingsConfig } from '../data';
import { list, nullable, num, obj, oneOf, str } from '../data/schema';
import { STARTING_ABILITIES } from '../abilities/abilities';
import { STARTING_SWORD, type Progress } from './GameState';

export const SAVE_VERSION = 7;
const STORAGE_KEY = 'paulinho-do-grau.save';
const TEXT_PREFIX = 'PAULINHO:';

/** O pedaço do localStorage que usamos. Nos testes entra um falso. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Uma função por versão antiga: a de número 1 transforma um save da versão 1 em versão 2, e assim por diante. */
type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migration> = {
  // Na versão 1 só existiam salas de teste. O jogo de verdade começa na primeira sala da fase.
  1: (data) => {
    if (typeof data.progress !== 'object') throw new Error('Save sem progresso');
    return {
      version: 2,
      progress: {
        roomId: 'S1',
        doorId: null,
        visitedRooms: ['S1'],
        abilities: [],
        flags: [],
        altarRoomId: 'S1',
        ashes: 0,
        dropped: null,
        deaths: 0,
        health: null,
        flasks: null,
      },
    };
  },
  // Na versão 3 o pulo duplo passou a ser inicial.
  2: (data) => {
    const progress = data.progress as Progress;
    return {
      version: 3,
      progress: { ...progress, abilities: [...new Set([...progress.abilities, ...STARTING_ABILITIES])] },
    };
  },
  // Na versão 4 chegaram as moedas e as espadas. Quem já tinha vencido o demônio recebe o prêmio dele.
  3: (data) => {
    const progress = data.progress as Progress;
    const coins = progress.flags.includes('demonio-derrotado') ? 2000 : 0;
    return {
      version: 4,
      progress: { ...progress, kills: 0, coins, swords: [STARTING_SWORD], sword: STARTING_SWORD },
    };
  },
  // Na versão 5 chegaram as bênçãos e a sineira.
  4: (data) => {
    const progress = data.progress as Progress;
    const fresh = { blessings: [], shrines: [], heard: [], talks: 0, toldDeaths: progress.deaths, killer: null };
    return { version: 5, progress: { ...progress, ...fresh } };
  },
  // Na versão 6 chegou o segundo mundo, e a S9, que esperava um chefe descartado, saiu do jogo.
  5: (data) => {
    const progress = data.progress as Progress;
    const keep = (id: string) => (id === 'S9' ? 'S8' : id);
    const { dropped } = progress;
    return {
      version: 6,
      progress: {
        ...progress,
        roomId: keep(progress.roomId),
        doorId: progress.roomId === 'S9' ? null : progress.doorId,
        altarRoomId: keep(progress.altarRoomId),
        visitedRooms: [...new Set(progress.visitedRooms.map(keep))],
        dropped: dropped && { ...dropped, roomId: keep(dropped.roomId) },
        camps: [keep(progress.altarRoomId)],
      },
    };
  },
  // Na versão 7 chegaram os arcos, os artefatos e as poções. Os anéis saem das marcas dos chefes, que já existiam.
  6: (data) => {
    const fresh = { bows: [], bow: null, artifacts: [], worn: [], potions: 0 };
    return { version: 7, progress: { ...(data.progress as Progress), ...fresh } };
  },
};

const progressSchema = obj({
  roomId: str(),
  doorId: nullable(str()),
  visitedRooms: list(str()),
  abilities: list(str()),
  flags: list(str()),
  altarRoomId: str(),
  camps: list(str()),
  ashes: num(0),
  dropped: nullable(obj({ roomId: str(), x: num(), y: num(), amount: num(0) })),
  deaths: num(0),
  kills: num(0),
  coins: num(0),
  swords: list(str()),
  sword: str(),
  bows: list(str()),
  bow: nullable(str()),
  artifacts: list(str()),
  worn: list(str()),
  potions: num(0),
  blessings: list(oneOf(blessingsConfig.map(({ id }) => id))),
  shrines: list(str()),
  heard: list(str()),
  talks: num(0),
  toldDeaths: num(0),
  killer: nullable(str()),
  health: nullable(num(0)),
  flasks: nullable(num(0)),
});
const saveSchema = obj({ version: num(SAVE_VERSION, SAVE_VERSION), progress: progressSchema });

export class SaveManager {
  /** Recebe uma função porque, com os dados do site bloqueados, só de tocar no localStorage já dá erro. */
  constructor(private readonly storage: () => SaveStorage) {}

  /** null = não há save ou ele está ilegível. Nunca quebra o jogo. */
  load(): Progress | null {
    try {
      const text = this.storage().getItem(STORAGE_KEY);
      return text === null ? null : this.parse(text);
    } catch {
      return null;
    }
  }

  /** false = o navegador não deixou gravar (aba anônima ou memória cheia). */
  save(progress: Progress): boolean {
    try {
      this.storage().setItem(STORAGE_KEY, this.stringify(progress));
      return true;
    } catch {
      return false;
    }
  }

  clear(): void {
    try {
      this.storage().removeItem(STORAGE_KEY);
    } catch {
      // Armazenamento bloqueado: não havia nada gravado para apagar.
    }
  }

  /** Texto para "copiar save". O formato só tem letras e números, para sobreviver a aplicativos de mensagem. */
  exportText(progress: Progress): string {
    const bytes = new TextEncoder().encode(this.stringify(progress));
    return TEXT_PREFIX + btoa(String.fromCharCode(...bytes));
  }

  /** "Colar save". null = o texto não é um save válido; nesse caso nada é alterado. */
  importText(text: string): Progress | null {
    const clean = text.trim();
    if (!clean.startsWith(TEXT_PREFIX)) return null;
    try {
      const binary = atob(clean.slice(TEXT_PREFIX.length));
      const progress = this.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))));
      return this.save(progress) ? progress : null;
    } catch {
      return null;
    }
  }

  private stringify(progress: Progress): string {
    return JSON.stringify({ version: SAVE_VERSION, progress });
  }

  private parse(text: string): Progress {
    let data = JSON.parse(text) as Record<string, unknown>;
    for (let version = Number(data.version); version < SAVE_VERSION; version++) {
      const migrate = MIGRATIONS[version];
      if (!migrate) throw new Error(`Save da versão ${version} não tem conversão`);
      data = migrate(data);
    }
    return saveSchema(data, 'save').progress;
  }
}
