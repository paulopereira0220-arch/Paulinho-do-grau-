import type { DialogueLine } from '../../data';
import type { Action } from '../../input/actions';
import type { Services } from '../../services';
import { writeInBlood } from '../bloodText';
import { el } from '../dom';
import hero from '../title/images/hero.webp';
import beelzebub from './images/beelzebub.webp';
import ringer from './images/ringer.webp';
import './talk.css';

/** Letras por segundo, e de quantas em quantas a voz faz um som. */
const SPEED = 46;
const VOICE_EVERY = 4;
const NAMES: Record<DialogueLine['who'], string> = {
  ringer: 'Raimundinha',
  hero: 'Paulinho do Grau',
  beelzebub: 'Belzebu',
};

/** Tempo em que os toques ainda não contam, depois de abrir, em milissegundos. */
const GRACE = 700;

/** Conversa com a sineira, ou com um chefe antes da luta. Um toque completa a fala; outro passa para a próxima. */
export class TalkPanel {
  private readonly name = el('b', 'talk-name');
  private readonly shown = el('span', '');
  /** O resto da fala já ocupa o lugar dela, invisível: as linhas não pulam. */
  private readonly rest = el('span', 'talk-rest');
  private readonly faces: Record<DialogueLine['who'], HTMLElement>;
  readonly element: HTMLElement;
  private lines: readonly DialogueLine[] = [];
  private index = 0;
  private openedAt = 0;
  private letters = 0;
  private frame = 0;
  private last = 0;

  constructor(private readonly services: Services) {
    const face = (who: DialogueLine['who'], image: string) => {
      const picture = el('i', `talk-face talk-${who}`);
      picture.style.backgroundImage = `url(${image})`;
      return picture;
    };
    this.faces = { ringer: face('ringer', ringer), hero: face('hero', hero), beelzebub: face('beelzebub', beelzebub) };
    this.element = el(
      'section',
      'talk',
      this.faces.hero,
      this.faces.ringer,
      this.faces.beelzebub,
      el('div', 'talk-box', this.name, el('p', 'talk-text', this.shown, this.rest), el('i', 'talk-next')),
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', () => this.advance());
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  open(lines: readonly DialogueLine[]): void {
    if (lines.length === 0) return;
    this.lines = lines;
    // Diante de um chefe, a conversa inteira fica vermelha.
    this.element.classList.toggle(
      'is-boss',
      lines.some(({ who }) => who === 'beelzebub'),
    );
    this.openedAt = performance.now();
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
    // Quem estava batendo sem parar não pula a primeira fala sem querer.
    if (performance.now() - this.openedAt < GRACE) return;
    const line = this.lines[this.index];
    if (!line) return;
    if (this.letters < line.text.length) this.reveal(line.text.length);
    else if (this.index + 1 < this.lines.length) this.say(this.index + 1);
    else this.close();
  }

  private say(index: number): void {
    this.index = index;
    const { who } = this.lines[index]!;
    this.name.classList.remove('bloody');
    if (who === 'beelzebub') writeInBlood(this.name, NAMES[who]);
    else this.name.textContent = NAMES[who];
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
