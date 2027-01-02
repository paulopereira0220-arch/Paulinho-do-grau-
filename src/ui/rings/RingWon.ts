import type { EventBus } from '../../services/EventBus';
import { writeInBlood } from '../bloodText';
import { el } from '../dom';
import { ringById, RING_IMAGES } from './rings';

const SHOWN_MS = 4600;

/** O anel chegou à mão do Paulinho: aparece grande no meio da tela, sem parar o jogo. */
export class RingWon {
  private readonly image = el('img', '');
  private readonly name = el('p', 'ring-won-name');
  private readonly label = el('p', 'ring-won-label', 'Anel de conquista');
  readonly element = el(
    'div',
    'ring-won',
    el('span', 'ring-won-jewel', el('i', 'ring-rays'), this.image),
    el('div', '', this.label, this.name),
  );
  private timer = 0;

  constructor(bus: EventBus) {
    this.image.alt = '';
    bus.on('ring:won', ({ id }) => {
      const { name, tone } = ringById(id);
      this.image.src = RING_IMAGES[id];
      this.element.style.setProperty('--tone', tone);
      writeInBlood(this.name, name);
      this.hide();
      requestAnimationFrame(() => this.element.classList.add('is-visible'));
      this.timer = window.setTimeout(() => this.hide(), SHOWN_MS);
    });
  }

  hide(): void {
    clearTimeout(this.timer);
    this.element.classList.remove('is-visible');
  }
}
