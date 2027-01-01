import type { InputManager } from '../input/InputManager';
import type { EventBus } from './EventBus';

export type PauseReason = 'menu' | 'map' | 'hero' | 'talk' | 'blessing' | 'portrait';

/** O jogo fica parado enquanto existir pelo menos um motivo. */
export class PauseController {
  private readonly reasons = new Set<PauseReason>();

  constructor(
    private readonly bus: EventBus,
    private readonly input: InputManager,
  ) {}

  get paused(): boolean {
    return this.reasons.size > 0;
  }

  has(reason: PauseReason): boolean {
    return this.reasons.has(reason);
  }

  set(reason: PauseReason, active: boolean): void {
    if (active === this.reasons.has(reason)) return;
    if (active) this.reasons.add(reason);
    else this.reasons.delete(reason);
    this.input.releaseAll();
    this.bus.emit('pause:changed', { paused: this.paused });
  }
}
