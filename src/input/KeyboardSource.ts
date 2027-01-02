import type { Action } from './actions';
import type { InputManager } from './InputManager';

const KEYS: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyJ: 'attack',
  Space: 'jump',
  KeyK: 'dash',
  KeyL: 'parry',
  KeyI: 'dimensional',
  KeyO: 'grab',
  KeyU: 'shoot',
  KeyQ: 'heal',
  KeyE: 'interact',
  KeyM: 'map',
  Escape: 'pause',
};

export class KeyboardSource {
  constructor(input: InputManager, target: Window = window) {
    target.addEventListener('keydown', (event) => {
      const action = KEYS[event.code];
      // Não rouba as teclas de quem está digitando em um campo de texto.
      if (!action || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      if (event.repeat) return;
      input.setDevice('keyboard');
      input.press(action, `key:${event.code}`);
    });
    target.addEventListener('keyup', (event) => {
      const action = KEYS[event.code];
      if (action) input.release(action, `key:${event.code}`);
    });
  }
}
