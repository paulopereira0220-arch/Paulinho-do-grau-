import type { EventBus } from './EventBus';

/** Vibração leve nos golpes, nos aparelhos que permitem (no iPhone o navegador não deixa). */
export class Haptics {
  constructor(bus: EventBus) {
    bus.on('combat:hit', ({ target, critical }) => this.vibrate(target === 'player' ? 45 : critical ? 30 : 12));
    bus.on('player:spiked', () => this.vibrate(45));
    bus.on('chains:broken', () => this.vibrate(160));
    bus.on('blessing:chosen', () => this.vibrate(60));
    bus.on('relic:taken', () => this.vibrate(120));
    bus.on('grab:cut', () => this.vibrate(25));
    bus.on('grab:slam', ({ last }) => this.vibrate(last ? 70 : 35));
    bus.on('combat:parried', () => this.vibrate(25));
  }

  private vibrate(milliseconds: number): void {
    navigator.vibrate?.(milliseconds);
  }
}
