/** Vida de qualquer personagem. */
export class Health {
  private value: number;

  constructor(private limit: number) {
    this.value = limit;
  }

  get max(): number {
    return this.limit;
  }

  /** Muda o tamanho da barra. A vida atual não muda, a não ser que passe do limite. */
  resize(max: number): void {
    this.limit = max;
    this.value = Math.min(this.value, max);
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
