/** Quadros observados antes de decidir. */
const WINDOW = 75;
/** Parte dos quadros que pode atrasar sem ninguém notar. */
const TOLERATED = 0.1;
/** Logo depois de abrir uma sala, os atrasos são do carregamento e não contam. */
const SETTLE_MS = 1000;
/** Uma pausa deste tamanho é troca de aplicativo, não lentidão. */
const ASLEEP_MS = 500;
/** Telas de 90, 120 Hz ou mais. */
const FAST_SCREEN_MS = 12.5;

/**
 * Mede se o aparelho dá conta do ritmo da tela. Quadros que atrasam de vez em quando são as travadinhas:
 * a média de quadros por segundo continua alta, mas o movimento dá trancos.
 *
 * Primeiro tenta um ritmo mais calmo e regular (metade dos quadros em telas rápidas); se não bastar, avisa
 * por `onSlow` que é hora de desenhar menos.
 */
export class FramePacer {
  private intervals: number[] = [];
  private settle = SETTLE_MS;
  private divider = 1;
  private turn = 0;
  private waiting = 0;
  private slowWindows = 0;

  constructor(private readonly onSlow: () => void) {}

  /** Chamado a cada sinal da tela. Devolve o tempo a avançar, ou null se este quadro deve ser pulado. */
  tick(delta: number): number | null {
    this.waiting += delta;
    this.turn = (this.turn + 1) % this.divider;
    if (this.turn !== 0) return null;
    const elapsed = this.waiting;
    this.waiting = 0;
    return elapsed;
  }

  /** Conta um quadro desenhado durante o jogo. */
  watch(elapsed: number): void {
    if (elapsed > ASLEEP_MS) return this.rest();
    if (this.settle > 0) {
      this.settle -= elapsed;
      return;
    }
    this.intervals.push(elapsed);
    if (this.intervals.length < WINDOW) return;
    const usual = [...this.intervals].sort((a, b) => a - b)[Math.floor(WINDOW * 0.2)]!;
    // Nunca exige mais que 60 por segundo de quem já está abaixo disso.
    const pace = Math.min(usual, 1000 / 60);
    const late = this.intervals.filter((each) => each > pace * 1.5).length / WINDOW;
    this.intervals = [];
    this.slowWindows = late > TOLERATED ? this.slowWindows + 1 : 0;
    if (this.slowWindows < 2) return;
    this.rest();
    if (this.divider === 1 && usual < FAST_SCREEN_MS) this.divider = 2;
    else this.onSlow();
  }

  /** Recomeça a medir: sala nova, pausa ou volta ao jogo. */
  rest(): void {
    this.intervals = [];
    this.slowWindows = 0;
    this.settle = SETTLE_MS;
  }
}
