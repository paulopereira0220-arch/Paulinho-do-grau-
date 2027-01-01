import { sceneryConfig } from '../../data';

/** Vento único da sala: capim, árvores, folhas e névoa obedecem a ele, e a rajada atravessa a tela. */
export class Wind {
  private time = 0;

  update(dt: number): void {
    this.time += dt;
  }

  get seconds(): number {
    return this.time;
  }

  /** De 0 (parado) a 1 (rajada) em um ponto do cenário. */
  strength(x = 0): number {
    const { calm, gust, gustEvery, travel } = sceneryConfig.wind;
    // A rajada vem da direita: o ponto mais à esquerda a sente depois.
    const moment = this.time + x / travel;
    const wave = Math.sin((moment / gustEvery) * Math.PI * 2) * 0.6 + Math.sin(moment * 1.7) * 0.4;
    return calm + gust * Math.max(0, wave);
  }

  /** Balanço de -1 a 1: inclina com o vento e treme mais na rajada. */
  sway(x: number, speed: number): number {
    const force = this.strength(x);
    return Math.max(-1, Math.min(1, -force * 0.6 + Math.sin(this.time * speed + x * 0.05) * (0.25 + force * 0.5)));
  }
}
