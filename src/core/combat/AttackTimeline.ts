export type AttackPhase = 'windup' | 'active' | 'recovery';

export interface AttackTiming {
  windup: number;
  active: number;
  recovery: number;
}

// Folga para somas de 1/60 não atrasarem uma fase em um passo.
const EPSILON = 1e-6;

/** Linha do tempo de um golpe: preparação, acerto e recuperação. Vale para o jogador, inimigos e chefes. */
export class AttackTimeline {
  private elapsed = 0;

  constructor(private readonly timing: AttackTiming) {}

  advance(dt: number): void {
    this.elapsed += dt;
  }

  get phase(): AttackPhase {
    const { windup, active } = this.timing;
    if (this.elapsed + EPSILON < windup) return 'windup';
    return this.elapsed + EPSILON < windup + active ? 'active' : 'recovery';
  }

  /** De 0 a 1 dentro da fase atual. */
  get phaseProgress(): number {
    const { windup, active } = this.timing;
    const { phase } = this;
    if (phase === 'recovery') return this.recoveryProgress;
    const progress = phase === 'windup' ? this.elapsed / windup : (this.elapsed - windup) / active;
    return Math.min(1, Math.max(0, progress));
  }

  /** De 0 a 1 dentro da recuperação. Antes dela, 0. */
  get recoveryProgress(): number {
    const { windup, active, recovery } = this.timing;
    return Math.min(1, Math.max(0, (this.elapsed + EPSILON - windup - active) / Math.max(recovery, EPSILON)));
  }

  get total(): number {
    const { windup, active, recovery } = this.timing;
    return windup + active + recovery;
  }

  /** Segundos até o golpe acabar. */
  get remaining(): number {
    return Math.max(0, this.total - this.elapsed);
  }

  get isDone(): boolean {
    return this.phase === 'recovery' && this.recoveryProgress >= 1;
  }
}
