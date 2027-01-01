export const STEPS_PER_SECOND = 60;
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;
const STEP_MS = 1000 / STEPS_PER_SECOND;
/** Depois de um engasgo, não tenta recuperar mais que isto: evita o jogo "pular". */
const MAX_FRAME_MS = 100;

/** Faz a lógica rodar 60 vezes por segundo em qualquer tela (60, 90 ou 120 Hz). */
export class FixedStepper {
  private accumulated = 0;

  /** Devolve de 0 a 1: quanto já passou do próximo passo, para suavizar o desenho. */
  advance(frameMs: number, step: () => void): number {
    this.accumulated += Math.min(frameMs, MAX_FRAME_MS);
    // A folga mínima evita perder um passo por arredondamento em telas de 60 Hz.
    while (this.accumulated >= STEP_MS - 0.001) {
      this.accumulated -= STEP_MS;
      step();
    }
    return Math.min(1, Math.max(0, this.accumulated / STEP_MS));
  }
}
