import { el } from '../dom';
import dragon from './images/coin-dragon.webp';
import runes from './images/coin-runes.webp';

/** A moeda de ouro girando: dragão de um lado, runas do outro. */
export function coinPicture(): HTMLElement {
  const face = (src: string) => {
    const image = el('img', '');
    image.src = src;
    image.alt = '';
    return image;
  };
  return el('span', 'coin', face(dragon), face(runes));
}

const COUNT_MS = 650;
const running = new WeakMap<HTMLElement, { shown: number; frame: number }>();

/** O número corre até o valor novo, como uma máquina contando moedas. */
export function countUp(element: HTMLElement, value: number, instant = false): void {
  const state = running.get(element) ?? { shown: 0, frame: 0 };
  running.set(element, state);
  cancelAnimationFrame(state.frame);
  const show = (amount: number) => {
    state.shown = amount;
    element.textContent = amount.toLocaleString('pt-BR');
  };
  if (instant) return show(value);
  const from = state.shown;
  const start = performance.now();
  const tick = (now: number) => {
    const progress = Math.min(1, Math.max(0, now - start) / COUNT_MS);
    show(Math.round(from + (value - from) * (1 - (1 - progress) ** 3)));
    if (progress < 1) state.frame = requestAnimationFrame(tick);
  };
  state.frame = requestAnimationFrame(tick);
}
