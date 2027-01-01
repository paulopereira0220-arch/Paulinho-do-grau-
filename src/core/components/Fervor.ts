/** Energia do Corte Dimensional: ganha com as garras e é gasta no golpe. */
export class Fervor {
  private value = 0;

  constructor(readonly max: number) {}

  get current(): number {
    return this.value;
  }

  gain(amount: number): void {
    this.value = Math.min(this.max, this.value + amount);
  }

  /** false = não há o suficiente, e nada é gasto. */
  spend(amount: number): boolean {
    if (this.value < amount) return false;
    this.value -= amount;
    return true;
  }

  empty(): void {
    this.value = 0;
  }
}
