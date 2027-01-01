import type { SwordConfig, SwordId } from '../../data';
import { paintSword, SWORD_FRAME } from '../../weapons/swordArt';
import { el } from '../dom';

/** Uma espada animada na interface. Quem mostra chama `paint` com o relógio da tela. */
export class SwordPicture {
  readonly element = el('canvas', 'sword-picture');
  private shown = '';

  constructor(
    private id: SwordId,
    /** Cada uma começa em um quadro, para não mexerem todas juntas. */
    private readonly offset = 0,
  ) {
    this.element.width = SWORD_FRAME.width;
    this.element.height = SWORD_FRAME.height;
  }

  show({ id }: SwordConfig): void {
    this.id = id;
  }

  paint(time: number): void {
    const frame = Math.floor(time * SWORD_FRAME.fps + this.offset) % SWORD_FRAME.count;
    const key = `${this.id}-${frame}`;
    if (key === this.shown) return;
    this.shown = key;
    paintSword(this.element, this.id, frame);
  }
}
