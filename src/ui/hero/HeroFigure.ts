import { el } from '../dom';
import burst from './images/heroes/paulinho-burst.webp';
import live from './images/heroes/paulinho-live.webp';

/** O Paulinho da escolha de herói: a animação do dono, sem mudar nada. Ao ser escolhido, ele surge em energia e se firma. */
export class HeroFigure {
  private readonly body = el('img', 'figure-body');
  private readonly energy = el('img', 'figure-energy');
  readonly element = el('div', 'figure', el('i', 'figure-floor'), this.body, this.energy);
  private loading: Promise<Blob> | null = null;
  private turn = 0;

  constructor() {
    this.body.alt = this.energy.alt = '';
    this.energy.src = burst;
  }

  /** Toca a chegada. A animação recomeça do quadro em que a pose é igual à do clarão. */
  async arrive(): Promise<void> {
    const turn = ++this.turn;
    this.element.classList.remove('is-arriving');
    this.loading ??= fetch(live).then((response) => response.blob());
    try {
      // Um endereço novo a cada vez: só assim o navegador recomeça a animação.
      const url = URL.createObjectURL(await this.loading);
      if (turn !== this.turn) return URL.revokeObjectURL(url);
      if (this.body.src.startsWith('blob:')) URL.revokeObjectURL(this.body.src);
      this.body.src = url;
      await Promise.all([this.body.decode(), this.energy.decode()]);
    } catch {
      this.loading = null;
      this.body.src = live;
    }
    if (turn === this.turn) this.element.classList.add('is-arriving');
  }
}
