import type { BlessingConfig } from '../../data';
import type { Action } from '../../input/actions';
import type { Services } from '../../services';
import { el } from '../dom';
import { medal } from './medal';
import './blessings.css';

/** Tempo sem aceitar toques: o dedo que apertou "Usar" não pode escolher sem querer. */
const GUARD_MS = 650;
/** A carta escolhida brilha antes de a tela fechar. */
const SEAL_MS = 850;

/** As três cartas do sino. É preciso escolher uma: não há botão de fechar. */
export class BlessingScreen {
  private readonly cards = el('div', 'blessing-cards');
  readonly element = el(
    'section',
    'screen blessing-screen',
    el('h2', 'screen-heading', 'O sino rachado canta'),
    el('p', 'blessing-note', 'Escolha uma bênção. Ela dura até você morrer.'),
    this.cards,
  );
  private openedAt = 0;
  private shrine: string | null = null;
  private timer = 0;

  constructor(private readonly services: Services) {
    this.element.hidden = true;
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(shrine: string | null, choices: readonly BlessingConfig[]): void {
    this.shrine = shrine;
    this.openedAt = performance.now();
    this.cards.classList.remove('is-sealed');
    this.cards.replaceChildren(...choices.map((choice, index) => this.card(choice, index)));
    this.element.hidden = false;
    this.services.pause.set('blessing', true);
  }

  /** Saiu do jogo antes de escolher: nada é dado e o sino continua tocando. */
  close(): void {
    clearTimeout(this.timer);
    this.element.hidden = true;
    this.services.pause.set('blessing', false);
  }

  handle(action: Action): void {
    const buttons = [...this.cards.querySelectorAll('button')];
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (action === 'right') buttons[(index + 1) % buttons.length]?.focus();
    else if (action === 'left') buttons.at(index <= 0 ? -1 : index - 1)?.focus();
    else if ((action === 'jump' || action === 'attack') && index >= 0) buttons[index]?.click();
  }

  private card(choice: BlessingConfig, index: number): HTMLElement {
    const button = el(
      'button',
      'blessing-card',
      medal(choice.id),
      el('b', 'blessing-name', choice.name),
      el('span', 'blessing-text', choice.text),
    );
    button.type = 'button';
    button.style.setProperty('--index', `${index}`);
    button.addEventListener('click', () => this.choose(choice, button));
    return button;
  }

  private choose({ id }: BlessingConfig, card: HTMLElement): void {
    if (performance.now() - this.openedAt < GUARD_MS || this.cards.classList.contains('is-sealed')) return;
    this.cards.classList.add('is-sealed');
    card.classList.add('is-chosen');
    this.services.blessings.choose(id, this.shrine);
    this.timer = window.setTimeout(() => this.close(), SEAL_MS);
  }
}
