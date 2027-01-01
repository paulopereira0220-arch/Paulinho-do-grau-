/** Vida de qualquer personagem. */
export class Health {
  private value: number;

  constructor(readonly max: number) {
    this.value = max;
  }

  get current(): number {
    return this.value;
  }

  get isEmpty(): boolean {
    return this.value <= 0;
  }

  damage(amount: number): void {
    this.value = Math.max(0, this.value - amount);
  }

  heal(amount: number): void {
    this.value = Math.min(this.max, this.value + amount);
  }

  refill(): void {
    this.value = this.max;
  }
}
