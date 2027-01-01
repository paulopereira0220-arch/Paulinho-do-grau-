import type { Action, InputDevice } from '../input/actions';

/** Todos os eventos do jogo e o que cada um carrega. */
export interface GameEvents {
  'input:pressed': { action: Action };
  'input:device': { device: InputDevice };
  'input:enabled': { actions: readonly Action[] };
  'pause:changed': { paused: boolean };
  'player:jumped': { double: boolean };
  'player:dashed': undefined;
  'player:landed': undefined;
  'room:change': { roomId: string; doorId: string };
  'room:entered': { roomId: string; name: string };
  'room:unknown': { roomId: string };
  'debug:stats': { fps: number; state: string; invulnerable: boolean; x: number; y: number; room: string };
  'debug:hitboxes': { visible: boolean };
  'debug:all-buttons': { visible: boolean };
}

type Listener<T> = (payload: T) => void;
type Args<T> = T extends undefined ? [] : [payload: T];

/** Os sistemas conversam por aqui, sem conhecer uns aos outros. */
export class EventBus {
  private readonly listeners = new Map<keyof GameEvents, Set<Listener<never>>>();

  /** Devolve uma função que cancela a inscrição. */
  on<K extends keyof GameEvents>(event: K, listener: Listener<GameEvents[K]>): () => void {
    let group = this.listeners.get(event);
    if (!group) this.listeners.set(event, (group = new Set()));
    group.add(listener as Listener<never>);
    return () => group.delete(listener as Listener<never>);
  }

  emit<K extends keyof GameEvents>(event: K, ...args: Args<GameEvents[K]>): void {
    // Copia a lista: alguém pode se descadastrar durante o aviso.
    for (const listener of [...(this.listeners.get(event) ?? [])]) {
      (listener as Listener<unknown>)(args[0]);
    }
  }
}
