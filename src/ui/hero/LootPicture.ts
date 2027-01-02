import { lootFrame } from '../../weapons/lootArt';
import { el } from '../dom';

/** Qualquer desenho animado da loja e da mochila. Quem mostra chama `paint` com o relógio da tela. */
export interface Picture {
  readonly element: HTMLCanvasElement;
  paint(time: number): void;
}

/** Arco, artefato, poção ou flecha. */
export class LootPicture implements Picture {
  readonly element = el('canvas', 'sword-picture loot-picture');
  private shown = -1;

  constructor(
    private readonly draw: (canvas: HTMLCanvasElement, frame: number) => void,
    private readonly offset = 0,
  ) {
    this.paint(0);
  }

  paint(time: number): void {
    const frame = lootFrame(time, this.offset);
    if (frame === this.shown) return;
    this.shown = frame;
    this.draw(this.element, frame);
  }
}
