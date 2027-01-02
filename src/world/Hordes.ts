import type { EventBus } from '../services/EventBus';
import { TILE_SIZE, tileToWorld, type HordeData, type HordeEnemy } from './roomData';

/** Aviso no chão antes de cada monstro sair. */
const OMEN_TIME = 0.8;
/** Intervalo entre um monstro e o próximo da mesma onda. */
const STAGGER = 0.22;
/** Respiro entre uma onda e outra. */
const BREATHER = 0.9;

/** Emboscadas da sala. Diz quem nasce a cada passo; quem cria o monstro é a sala. */
export class Hordes {
  private readonly waiting: Set<HordeData>;
  private active: HordeData | null = null;
  private wave = 0;
  private queue: { in: number; enemy: HordeEnemy; warned: boolean }[] = [];

  constructor(
    hordes: readonly HordeData[],
    private readonly bus: EventBus,
    private readonly onWon: () => void,
  ) {
    this.waiting = new Set(hordes);
  }

  /** Quantas ainda não foram vencidas. */
  get left(): number {
    return this.waiting.size + (this.active ? 1 : 0);
  }

  get isActive(): boolean {
    return this.active !== null;
  }

  /** `alive` é quantos monstros da horda ainda estão de pé. Devolve os que nascem agora. */
  update(dt: number, player: { x: number; y: number }, alive: number): HordeEnemy[] {
    if (!this.active) {
      const found = [...this.waiting].find((horde) => this.isInside(horde, player));
      if (!found) return [];
      this.waiting.delete(found);
      this.active = found;
      this.wave = 0;
      this.callWave(0);
    }
    for (const item of this.queue) {
      item.in -= dt;
      if (item.warned || item.in > OMEN_TIME) continue;
      item.warned = true;
      this.bus.emit('horde:omen', { ...tileToWorld(item.enemy), seconds: OMEN_TIME });
    }
    const born = this.queue.filter((item) => item.in <= 0).map(({ enemy }) => enemy);
    this.queue = this.queue.filter((item) => item.in > 0);
    for (const enemy of born) this.bus.emit('horde:birth', tileToWorld(enemy));
    if (born.length === 0 && this.queue.length === 0 && alive === 0) this.advance();
    return born;
  }

  private advance(): void {
    this.wave++;
    if (this.wave < this.active!.waves.length) return this.callWave(BREATHER);
    this.active = null;
    this.bus.emit('horde:won');
    this.onWon();
  }

  private callWave(delay: number): void {
    const { waves } = this.active!;
    this.bus.emit('horde:wave', { wave: this.wave + 1, total: waves.length });
    this.queue = waves[this.wave]!.map((enemy, index) => ({
      enemy,
      warned: false,
      in: delay + OMEN_TIME + index * STAGGER,
    }));
  }

  private isInside({ area }: HordeData, { x, y }: { x: number; y: number }): boolean {
    const [tx, ty] = [x / TILE_SIZE, (y - 1) / TILE_SIZE];
    return tx >= area.x && tx < area.x + area.w && ty >= area.y && ty < area.y + area.h;
  }
}
