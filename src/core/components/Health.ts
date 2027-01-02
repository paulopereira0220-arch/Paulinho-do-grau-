/** Vida de qualquer personagem. */
export class Health {
  private value: number;
  /** A vida não desce daqui. Serve para quem muda de forma em vez de morrer. */
  floor = 0;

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
    this.value = Math.max(Math.min(this.floor, this.value), this.value - amount);
  }

  heal(amount: number): void {
    this.value = Math.min(this.max, this.value + amount);
  }

  /** Enche até este ponto, sem nunca baixar. */
  raiseTo(amount: number): void {
    this.value = Math.max(this.value, Math.min(this.max, amount));
  }

  refill(): void {
    this.value = this.max;
  }
}
