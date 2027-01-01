import type { DialogueLine } from '../../data';
import type { Action } from '../../input/actions';
import type { Services } from '../../services';
import { el } from '../dom';
import hero from '../title/images/hero.webp';
import ringer from './images/ringer.webp';
import './talk.css';

/** Letras por segundo, e de quantas em quantas a voz faz um som. */
const SPEED = 46;
const VOICE_EVERY = 4;
const NAMES = { ringer: 'Raimundinha', hero: 'Paulinho do Grau' } as const;

/** Conversa com a sineira. Um toque completa a fala; outro passa para a próxima. */
export class TalkPanel {
  private readonly name = el('b', 'talk-name');
  private readonly shown = el('span', '');
  /** O resto da fala já ocupa o lugar dela, invisível: as linhas não pulam. */
  private readonly rest = el('span', 'talk-rest');
  private readonly faces: Record<DialogueLine['who'], HTMLElement>;
  readonly element: HTMLElement;
  private lines: readonly DialogueLine[] = [];
  private index = 0;
  private letters = 0;
  private frame = 0;
  private last = 0;

  constructor(private readonly services: Services) {
    const face = (who: DialogueLine['who'], image: string) => {
      const picture = el('i', `talk-face talk-${who}`);
      picture.style.backgroundImage = `url(${image})`;
      return picture;
    };
    this.faces = { ringer: face('ringer', ringer), hero: face('hero', hero) };
    this.element = el(
      'section',
      'talk',
      this.faces.hero,
      this.faces.ringer,
      el('div', 'talk-box', this.name, el('p', 'talk-text', this.shown, this.rest), el('i', 'talk-next')),
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', () => this.advance());
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(lines: readonly DialogueLine[]): void {
    this.lines = lines;
    this.element.hidden = false;
    this.services.pause.set('talk', true);
    this.say(0);
  }

  close(): void {
    cancelAnimationFrame(this.frame);
    this.element.hidden = true;
    this.services.pause.set('talk', false);
  }

  handle(action: Action): void {
    if (action === 'pause') this.close();
    else if (action === 'jump' || action === 'attack' || action === 'interact') this.advance();
  }

  private advance(): void {
    const line = this.lines[this.index];
    if (!line) return;
    if (this.letters < line.text.length) this.reveal(line.text.length);
    else if (this.index + 1 < this.lines.length) this.say(this.index + 1);
    else this.close();
  }

  private say(index: number): void {
    this.index = index;
    const { who } = this.lines[index]!;
    this.name.textContent = NAMES[who];
    this.element.dataset.who = who;
    for (const [id, face] of Object.entries(this.faces)) face.classList.toggle('is-talking', id === who);
    this.reveal(0);
    cancelAnimationFrame(this.frame);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.type);
  }

  private reveal(letters: number): void {
    const { text } = this.lines[this.index]!;
    this.letters = letters;
    const count = Math.floor(letters);
    this.shown.textContent = text.slice(0, count);
    this.rest.textContent = text.slice(count);
    this.element.classList.toggle('is-done', count >= text.length);
  }

  private readonly type = (now: number): void => {
    const { text, who } = this.lines[this.index]!;
    const before = Math.floor(this.letters / VOICE_EVERY);
    const next = Math.min(text.length, this.letters + (Math.min(100, now - this.last) / 1000) * SPEED);
    this.last = now;
    if (this.letters >= text.length) return;
    this.reveal(next);
    if (Math.floor(next / VOICE_EVERY) > before) this.services.bus.emit('npc:voice', { who });
    this.frame = requestAnimationFrame(this.type);
  };
}
