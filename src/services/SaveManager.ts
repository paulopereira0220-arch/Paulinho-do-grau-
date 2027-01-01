import { list, nullable, num, obj, str } from '../data/schema';
import type { Progress } from './GameState';

export const SAVE_VERSION = 1;
const STORAGE_KEY = 'paulinho-do-grau.save';
const TEXT_PREFIX = 'PAULINHO:';

/** O pedaço do localStorage que usamos. Nos testes entra um falso. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Uma função por versão antiga: a de número 1 transforma um save da versão 1 em versão 2, e assim por diante. */
type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migration> = {};

const progressSchema = obj({
  roomId: str(),
  doorId: nullable(str()),
  visitedRooms: list(str()),
  abilities: list(str()),
  flags: list(str()),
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
