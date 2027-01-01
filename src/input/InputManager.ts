import type { EventBus } from '../services/EventBus';
import { ACTIONS, type Action, type InputDevice } from './actions';

interface ActionState {
  /** Quem está segurando a ação agora (um dedo, uma tecla...). Dois dedos não se atrapalham. */
  holders: Set<string>;
  /** Apertada desde o último passo. Guarda toques rápidos que começam e terminam entre dois passos. */
  pending: boolean;
  held: boolean;
  pressed: boolean;
  released: boolean;
  /** Segundos desde o último aperto. Infinito = nunca, ou já aproveitado. */
  age: number;
}

/** Único lugar que o jogo consulta para saber o que o jogador está apertando. */
export class InputManager {
  private readonly states = new Map<Action, ActionState>(
    ACTIONS.map((action) => [
      action,
      { holders: new Set<string>(), pending: false, held: false, pressed: false, released: false, age: Infinity },
    ]),
  );
  private currentDevice: InputDevice;

  constructor(
    private readonly bus: EventBus,
    initialDevice: InputDevice,
  ) {
    this.currentDevice = initialDevice;
  }

  get device(): InputDevice {
    return this.currentDevice;
  }

  setDevice(device: InputDevice): void {
    if (device === this.currentDevice) return;
    this.currentDevice = device;
    this.bus.emit('input:device', { device });
  }

  press(action: Action, holder: string): void {
    const state = this.state(action);
    if (state.holders.has(holder)) return;
    const wasFree = state.holders.size === 0;
    state.holders.add(holder);
    if (!wasFree) return;
    state.pending = true;
    this.bus.emit('input:pressed', { action });
  }

  release(action: Action, holder: string): void {
    this.state(action).holders.delete(holder);
  }

  /** Solta tudo. Usado ao pausar ou trocar de aplicativo, para nenhum botão ficar preso. */
  releaseAll(): void {
    for (const state of this.states.values()) {
      state.holders.clear();
      state.pending = false;
      state.held = false;
      state.pressed = false;
      state.released = false;
      state.age = Infinity;
    }
  }

  /** Chamado uma vez por passo fixo do jogo, antes da lógica. */
  tick(dt: number): void {
    for (const state of this.states.values()) {
      const held = state.holders.size > 0 || state.pending;
      state.pressed = state.pending;
      state.age = state.pending ? 0 : state.age + dt;
      state.released = state.held && !held;
      state.held = held;
      state.pending = false;
    }
  }

  isHeld(action: Action): boolean {
    return this.state(action).held;
  }

  justPressed(action: Action): boolean {
    return this.state(action).pressed;
  }

  /** Apertou há pouco? Serve para aceitar comandos dados um instante antes da hora. */
  wasPressedWithin(action: Action, seconds: number): boolean {
    return this.state(action).age <= seconds;
  }

  /** Marca o aperto como já usado, para não valer duas vezes. */
  consume(action: Action): void {
    this.state(action).age = Infinity;
  }

  justReleased(action: Action): boolean {
    return this.state(action).released;
  }

  /** -1 esquerda, 1 direita, 0 parado. */
  get moveX(): -1 | 0 | 1 {
    const left = this.isHeld('left');
    const right = this.isHeld('right');
    if (left === right) return 0;
    return left ? -1 : 1;
  }

  private state(action: Action): ActionState {
    return this.states.get(action)!;
  }
}
