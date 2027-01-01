import { el } from './dom';

const DROPS = 4;

/** Escreve com letras de sangue: o texto e algumas gotas que se soltam dele. */
export function writeInBlood(target: HTMLElement, text: string): void {
  const drops = Array.from({ length: DROPS }, (_, i) => {
    const drop = el('i', 'blood-drop');
    drop.style.left = `${8 + ((i + Math.random() * 0.8) / DROPS) * 88}%`;
    drop.style.animationDelay = `${0.2 + Math.random() * 1.6}s`;
    return drop;
  });
  target.classList.add('bloody');
  target.replaceChildren(el('span', 'blood-letters', text), ...drops);
}

export function bloodLine(className: string, text: string): HTMLElement {
  const line = el('p', className);
  writeInBlood(line, text);
  return line;
}
