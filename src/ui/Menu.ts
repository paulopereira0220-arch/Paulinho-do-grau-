import type { Action } from '../input/actions';
import { el } from './dom';

export interface MenuItem {
  label: string;
  onSelect: () => void;
}

/** Lista de botões que funciona com o polegar, com as setas do teclado e com o controle. */
export class Menu {
  readonly element = el('div', 'menu');

  setItems(items: readonly MenuItem[]): void {
    this.element.replaceChildren(
      ...items.map(({ label, onSelect }) => {
        const button = el('button', 'menu-button', label);
        button.type = 'button';
        button.addEventListener('click', onSelect);
        return button;
      }),
    );
  }

  handle(action: Action): void {
    const buttons = [...this.element.querySelectorAll('button')];
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (action === 'jump' || action === 'attack') buttons[Math.max(0, index)]?.click();
    // No controle, "para cima" do D-pad é a ação de interagir.
    else if (action === 'down') buttons[(index + 1) % buttons.length]?.focus();
    else if (action === 'up' || action === 'interact') buttons.at(index <= 0 ? -1 : index - 1)?.focus();
  }
}
