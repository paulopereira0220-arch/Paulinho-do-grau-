import type { EventBus } from '../services/EventBus';
import type { GameState } from '../services/GameState';
import type { Blessings } from '../blessings/Blessings';
import type { Vitals } from '../services/Vitals';
import { talk } from './dialogue';
import { Locks } from './Locks';
import { isSolidAt, isSpikeAt, TILE_SIZE, tileToWorld, type DoorData, type RoomData } from './roomData';

/** Folga larga: no celular é difícil parar no ponto exato. */
const REACH = { x: 34, y: 24 };
const PICKUP = { x: 20, y: 44 };
/** O que se anuncia quando cada chefe morre. */
const FALLEN: Record<string, string> = {
  'demonio-derrotado': 'O selo da torre, no Refúgio, se quebrou!',
  'viuva-derrotada': 'A Viúva do Enxofre derreteu!',
  'belzebu-derrotado': 'Belzebu apodreceu de vez!',
};
/** Espaço livre entre o portal e o que mais se usa na sala. */
const PORTAL_GAP = 60;
/** Meia largura de chão firme que um lugar precisa ter para ser seguro. */
const SAFE_HALF = 14;

interface Explorer {
  readonly x: number;
  readonly y: number;
  readonly onFloor: boolean;
  readonly state: string;
}

interface Target {
  x: number;
  y: number;
  /** Falso enquanto não dá para usar nem há botão. */
  ready?: boolean;
  /** Devolve a porta por onde se sai, quando for uma passagem. */
  use(): DoorData | null;
}

/** Regras do mundo que não são de luta: altar, alavanca, passagens, espinhos, dicas e cinzas caídas. */
export class Exploration {
  /** Último chão firme, longe dos espinhos. */
  safe: { x: number; y: number };
  /** Portal do chefe. Fica invisível até o chefe morrer. */
  readonly portal: (Target & { ready: boolean }) | null = null;
  readonly locks: Locks;
  private readonly targets: Target[];
  private hint: string | null = null;
  private warned = false;

  constructor(
    private readonly room: RoomData,
    entry: { x: number; y: number },
    private readonly state: GameState,
    private readonly vitals: Vitals,
    private readonly bus: EventBus,
    private readonly blessings: Blessings,
  ) {
    this.safe = { x: entry.x, y: entry.y };
    this.locks = new Locks(room, state, bus);
    this.targets = [
      ...room.props.flatMap((prop) => {
        const place = tileToWorld(prop);
        if (prop.kind === 'altar') return [{ ...place, use: () => this.rest() }];
        if (prop.kind === 'lever') return [{ ...place, use: () => this.pull(prop.flag, prop.needs) }];
        if (prop.kind === 'oldRinger') return [{ ...place, use: () => this.speak() }];
        if (prop.kind === 'shrine') return [this.shrineAt(place)];
        if (prop.kind === 'relic' && prop.flag) return [this.relicAt(place, prop.flag)];
        return [];
      }),
      ...room.doors.flatMap((door) => {
        const { area, gate } = door;
        if (!gate) return [];
        const place = tileToWorld({ x: area.x + (area.w - 1) / 2, y: area.y + area.h - 1 });
        return [{ ...place, use: () => this.pass(door, gate) }];
      }),
    ];
    const gate = room.props.find(({ kind }) => kind === 'portal');
    if (!gate?.flag) return;
    const { flag, needs } = gate;
    this.portal = { ...tileToWorld(gate), ready: !needs || state.hasFlag(needs), use: () => this.cross(flag) };
    this.targets.push(this.portal);
  }

  /** O que dá para usar daqui, ou null. */
  target({ x, y, onFloor }: Explorer): Target | null {
    if (!onFloor) return null;
    const near = this.targets.filter(
      (spot) => spot.ready !== false && Math.abs(spot.x - x) <= REACH.x && Math.abs(spot.y - y) <= REACH.y,
    );
    return near.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
  }

  update(player: Explorer): void {
    const { x, y } = player;
    if (player.onFloor && player.state !== 'hurt' && this.isFirm(x, y)) this.safe = { x, y };
    const tile = x / TILE_SIZE;
    const hint = this.room.hints.find((spot) => tile >= spot.x && tile < spot.x + spot.w)?.text ?? null;
    if (hint !== this.hint) this.bus.emit('hint:show', { text: (this.hint = hint) });
    this.pickAshes(x, y);
    this.warnSeal(x, y);
  }

  /** Fechada por um selo antigo ou por quem ainda vive na sala. */
  isSealed(door: DoorData): boolean {
    return this.isBloodSealed(door) || this.locks.isClosed(door);
  }

  private isBloodSealed({ seal }: DoorData): boolean {
    return seal !== null && !this.state.hasFlag(seal);
  }

  touchesSpikes(x: number, y: number, halfWidth: number): boolean {
    return [-halfWidth, 0, halfWidth].some((dx) => isSpikeAt(this.room, x + dx, y - 2));
  }

  /** Um inimigo morreu: guarda as cinzas que ele deixou. */
  collect(amount: number): void {
    if (amount <= 0) return;
    this.state.gainAshes(amount);
    this.bus.emit('ashes:changed', { amount: this.state.progress.ashes, gained: amount });
  }

  /** O chefe caiu: não volta mais. */
  defeat({ once }: Pick<RoomData['enemies'][number], 'once'>): void {
    if (!once || this.state.hasFlag(once)) return;
    this.state.setFlag(once);
    this.bus.emit('notice', { text: FALLEN[once] ?? 'O dono deste lugar caiu!' });
    this.bus.emit('save:request');
  }

  /** O corpo do chefe se desfez: o portal nasce ali, sem tapar a alavanca nem a passagem. */
  openPortal(x: number): void {
    const { portal } = this;
    if (!portal || portal.ready) return;
    const width = (this.room.tiles[0]?.length ?? 0) * TILE_SIZE;
    const center = width / 2;
    const isClear = (spot: number) =>
      Math.min(spot, width - spot) >= PORTAL_GAP &&
      this.targets.every((other) => other === portal || Math.abs(other.x - spot) >= PORTAL_GAP) &&
      this.isFirm(spot - 24, portal.y) &&
      this.isFirm(spot + 24, portal.y);
    while (!isClear(x) && Math.abs(x - center) > 8) x += x < center ? 8 : -8;
    portal.x = Math.round(x);
    portal.ready = true;
    this.bus.emit('portal:opened', { x: portal.x, y: portal.y });
    this.bus.emit('notice', { text: 'Um portal se abriu! Chegue perto e toque em Usar' });
  }

  /** Emboscada vencida: devolve um frasco. */
  endHorde(): void {
    this.vitals.gainFlask();
    this.bus.emit('notice', { text: 'Horda vencida! Você ganhou um frasco' });
  }

  private cross(flag: string): null {
    const first = !this.state.hasFlag(flag);
    this.state.setFlag(flag);
    this.bus.emit('save:request');
    this.bus.emit('portal:entered', { x: this.portal!.x, y: this.portal!.y, flag, first });
    return null;
  }

  private isFirm(x: number, y: number): boolean {
    return [-SAFE_HALF, SAFE_HALF].every(
      (dx) => isSolidAt(this.room, x + dx, y + 4) && !isSpikeAt(this.room, x + dx, y - 2),
    );
  }

  /** Explica as grades uma vez a cada visita. */
  private warnSeal(x: number, y: number): void {
    if (this.warned) return;
    this.warned = this.room.doors.some((door) => {
      const spot = tileToWorld(door.arrive);
      return this.isBloodSealed(door) && Math.abs(spot.x - x) < 40 && Math.abs(spot.y - y) < 24;
    });
    if (this.warned) this.bus.emit('notice', { text: 'Selado com sangue. Só abre quando o demônio cair' });
  }

  private pickAshes(x: number, y: number): void {
    const { dropped } = this.state.progress;
    if (!dropped || dropped.roomId !== this.room.id) return;
    if (Math.abs(dropped.x - x) > PICKUP.x || Math.abs(dropped.y - y) > PICKUP.y) return;
    const gained = this.state.recoverAshes();
    this.bus.emit('ashes:changed', { amount: this.state.progress.ashes, gained });
    this.bus.emit('notice', { text: `Você recuperou ${gained} cinzas` });
    this.bus.emit('save:request');
  }

  /** A velha sineira tem sempre algo a dizer. */
  private speak(): null {
    const lines = talk(this.state);
    this.bus.emit('npc:talk', { lines });
    this.bus.emit('save:request');
    return null;
  }

  /** Sino da bênção. Depois da escolha ele se cala até a próxima morte. */
  private shrineAt(place: { x: number; y: number }): Target {
    const { blessings, room } = this;
    return {
      ...place,
      get ready() {
        return !blessings.isSilent(room.id);
      },
      use: () => {
        blessings.offer(room.id);
        return null;
      },
    };
  }

  /** Relíquia: mais vida, uma vez só e para sempre. */
  private relicAt(place: { x: number; y: number }, flag: string): Target {
    const { state, vitals, bus } = this;
    return {
      ...place,
      get ready() {
        return !state.hasFlag(flag);
      },
      use: () => {
        state.setFlag(flag);
        vitals.setBonus(state.bonusHealth);
        vitals.rest();
        bus.emit('relic:taken', { ...place, bonus: state.bonusHealth, health: vitals.health.max });
        bus.emit('save:request');
        return null;
      },
    };
  }

  private rest(): null {
    this.vitals.rest();
    this.state.setAltar(this.room.id);
    this.bus.emit('altar:used');
    this.bus.emit('notice', { text: 'Vida e frascos cheios. Jogo salvo' });
    this.bus.emit('save:request');
    return null;
  }

  private pull(flag: string | null, needs: string | null): null {
    if (needs && !this.state.hasFlag(needs)) {
      this.bus.emit('notice', { text: 'A alavanca está presa enquanto o demônio viver' });
    } else if (flag && !this.state.hasFlag(flag)) {
      this.state.setFlag(flag);
      this.bus.emit('lever:pulled');
      this.bus.emit('notice', { text: 'Atalho aberto!' });
      this.bus.emit('save:request');
    }
    return null;
  }

  private pass(door: DoorData, gate: string): DoorData | null {
    if (this.state.hasFlag(gate)) return door;
    this.bus.emit('notice', { text: 'Trancado. Falta puxar a alavanca' });
    return null;
  }
}
