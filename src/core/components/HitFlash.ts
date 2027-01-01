/** Clarão branco rápido em quem levou um golpe. Só conta o tempo; quem desenha usa `isOn`. */
export class HitFlash {
  private remaining = 0;

  constructor(private readonly duration: number) {}

  trigger(): void {
    this.remaining = this.duration;
  }

  update(dt: number): void {
    this.remaining = Math.max(0, this.remaining - dt);
  }

  get isOn(): boolean {
    return this.remaining > 0;
  }
}
