import type { PlayerConfig } from '../data';
import { jumpPhysics } from './jumpPhysics';

/** O que a lógica precisa saber e fazer com o corpo físico. No jogo é o Phaser; nos testes, um corpo falso. */
export interface PhysicsBody {
  readonly onFloor: boolean;
  readonly onCeiling: boolean;
  setVelocity(x: number, y: number): void;
}

/** Cuida da velocidade do jogador. Não sabe nada de botões nem de desenho. */
export class PlayerMotor {
  velocityX = 0;
  velocityY = 0;
  facing: 1 | -1 = 1;
  private readonly gravity: number;
  private readonly jumpSpeed: number;

  constructor(
    private readonly config: PlayerConfig,
    private readonly body: PhysicsBody,
  ) {
    const height = config.jumpHeight + config.jumpClearance;
    ({ gravity: this.gravity, jumpSpeed: this.jumpSpeed } = jumpPhysics(height, config.timeToApex));
  }

  get onFloor(): boolean {
    return this.body.onFloor && this.velocityY >= 0;
  }

  /** Vale no passo em que toca o chão, antes de a velocidade zerar. */
  get isHardLanding(): boolean {
    return this.velocityY > this.config.softLandingSpeed;
  }

  run(direction: -1 | 0 | 1): void {
    this.velocityX = direction * this.config.runSpeed;
    if (direction !== 0) this.facing = direction;
  }

  jump(): void {
    this.velocityY = -this.jumpSpeed;
  }

  /** Último passo da lógica: aplica a gravidade e entrega a velocidade para a física. */
  apply(dt: number): void {
    if (this.body.onCeiling && this.velocityY < 0) this.velocityY = 0;
    if (this.onFloor) this.velocityY = 0;
    const before = this.velocityY;
    const gravity = before < 0 ? this.gravity : this.gravity * this.config.fallGravityMultiplier;
    this.velocityY = Math.min(before + gravity * dt, this.config.maxFallSpeed);
    // A média entre antes e depois faz o pulo ter exatamente a altura pedida.
    this.body.setVelocity(this.velocityX, (before + this.velocityY) / 2);
  }
}
