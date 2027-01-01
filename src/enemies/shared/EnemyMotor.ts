import type { PhysicsBody } from '../../player/PlayerMotor';

const MAX_FALL = 420;
/** Empurrão mínimo para baixo, para a física continuar sentindo o piso. */
const FLOOR_CONTACT_SPEED = 12;

/** Velocidade de um inimigo que anda ou voa. */
export class EnemyMotor {
  velocityX = 0;
  velocityY = 0;
  /** Parte da velocidade que sobra com o frio das espadas. */
  pace = 1;
  /** Voando, a gravidade não age. */
  flying = false;

  constructor(
    readonly body: PhysicsBody,
    private readonly gravity: number,
  ) {}

  get onFloor(): boolean {
    return this.body.onFloor && this.velocityY >= 0;
  }

  /** Aproxima a velocidade do alvo aos poucos, para o corpo ter peso. */
  walk(target: number, dt: number, acceleration = 700): void {
    const change = acceleration * dt;
    this.velocityX += Math.min(change, Math.max(-change, target - this.velocityX));
  }

  fly(x: number, y: number, dt: number, acceleration = 420): void {
    this.walk(x, dt, acceleration);
    const change = acceleration * dt;
    this.velocityY += Math.min(change, Math.max(-change, y - this.velocityY));
  }

  launch(x: number, y: number): void {
    this.velocityX = x;
    this.velocityY = y;
  }

  apply(dt: number): void {
    if (this.flying) {
      this.body.setVelocity(this.velocityX * this.pace, this.velocityY * this.pace);
      return;
    }
    if (this.onFloor) {
      this.velocityY = 0;
      this.body.setVelocity(this.velocityX * this.pace, FLOOR_CONTACT_SPEED);
      return;
    }
    this.velocityY = Math.min(MAX_FALL, this.velocityY + this.gravity * dt);
    this.body.setVelocity(this.velocityX * this.pace, this.velocityY);
  }
}
