import type { Action } from './actions';
import type { InputManager } from './InputManager';

// Numeração padrão dos navegadores para um controle no formato Xbox.
const BUTTONS: Record<number, Action> = {
  0: 'jump',
  1: 'dash',
  2: 'attack',
  3: 'dimensional',
  4: 'parry',
  5: 'heal',
  6: 'shoot',
  7: 'grab',
  8: 'map',
  9: 'pause',
  12: 'interact',
  13: 'down',
  14: 'left',
  15: 'right',
};
const STICK_DEAD_ZONE = 0.35;

/** O navegador não avisa quando um botão do controle muda, então é preciso perguntar a cada quadro. */
export class GamepadSource {
  private readonly down = new Set<string>();

  constructor(private readonly input: InputManager) {}

  poll(): void {
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      const prefix = `pad${pad.index}`;
      pad.buttons.forEach((button, index) => {
        const action = BUTTONS[index];
        if (action) this.set(`${prefix}:b${index}`, action, button.pressed);
      });
      const x = pad.axes[0] ?? 0;
      const y = pad.axes[1] ?? 0;
      this.set(`${prefix}:left`, 'left', x < -STICK_DEAD_ZONE);
      this.set(`${prefix}:right`, 'right', x > STICK_DEAD_ZONE);
      this.set(`${prefix}:up`, 'up', y < -STICK_DEAD_ZONE);
      this.set(`${prefix}:down`, 'down', y > STICK_DEAD_ZONE);
    }
  }

  private set(holder: string, action: Action, pressed: boolean): void {
    if (pressed === this.down.has(holder)) return;
    if (pressed) {
      this.down.add(holder);
      this.input.setDevice('gamepad');
      this.input.press(action, holder);
    } else {
      this.down.delete(holder);
      this.input.release(action, holder);
    }
  }
}
