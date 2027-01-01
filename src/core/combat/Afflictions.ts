/** Males que as espadas deixam no inimigo. Os três primeiros tiram vida aos poucos. */
export type AfflictionKind = 'burn' | 'poison' | 'chill';
export interface Affliction {
  kind: AfflictionKind;
  /** Dano por segundo; no frio, a velocidade que sobra (0.5 = metade). */
  amount: number;
  seconds: number;
}

/** O dano sai em pancadinhas, para dar tempo de ler os números. */
const TICK = 0.5;

/** Queimadura, veneno e frio de um inimigo. O mesmo mal não se soma: só recomeça a contar. */
export class Afflictions {
  private readonly active = new Map<AfflictionKind, { amount: number; left: number; next: number }>();

  add({ kind, amount, seconds }: Affliction): void {
    const current = this.active.get(kind);
    this.active.set(kind, { amount, left: seconds, next: current?.next ?? TICK });
  }

  has(kind: AfflictionKind): boolean {
    return this.active.has(kind);
  }

  clear(): void {
    this.active.clear();
  }

  /** Quanto ele anda do normal. */
  get pace(): number {
    return this.active.get('chill')?.amount ?? 1;
  }

  /** Avança o tempo e devolve o que doeu agora. */
  update(dt: number): { kind: AfflictionKind; damage: number }[] {
    const pains: { kind: AfflictionKind; damage: number }[] = [];
    for (const [kind, state] of this.active) {
      state.left -= dt;
      state.next -= dt;
      if (kind !== 'chill' && state.next <= 1e-6) {
        state.next += TICK;
        pains.push({ kind, damage: Math.max(1, Math.round(state.amount * TICK)) });
      }
      if (state.left <= 1e-6) this.active.delete(kind);
    }
    return pains;
  }
}
