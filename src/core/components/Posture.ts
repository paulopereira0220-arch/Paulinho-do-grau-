/** Equilíbrio do inimigo. Quando zera, ele fica aberto para uma execução. */
export class Posture {
  private value: number;
  private calm = 0;

  constructor(
    readonly max: number,
    private readonly recoveryPerSecond: number,
    private readonly recoveryDelay: number,
  ) {
    this.value = max;
  }

  get current(): number {
    return this.value;
  }

  /** Devolve true só no golpe que quebra a postura. */
  damage(amount: number): boolean {
    if (this.value <= 0) return false;
    this.calm = 0;
    this.value = Math.max(0, this.value - amount);
    return this.value === 0;
  }

  update(dt: number): void {
    this.calm += dt;
    if (this.value > 0 && this.calm >= this.recoveryDelay) {
      this.value = Math.min(this.max, this.value + this.recoveryPerSecond * dt);
    }
  }

  refill(): void {
    this.value = this.max;
  }
}
