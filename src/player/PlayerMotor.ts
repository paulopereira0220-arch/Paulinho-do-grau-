import type { PlayerConfig } from '../data';
import type { Wait } from './waits';
import { jumpPhysics } from './jumpPhysics';

/** O que a lógica precisa saber e fazer com o corpo físico. No jogo é o Phaser; nos testes, um corpo falso. */
export interface PhysicsBody {
  readonly onFloor: boolean;
  readonly onCeiling: boolean;
  /** Posição dos pés, em pixels. */
  readonly x: number;
  readonly y: number;
  setVelocity(x: number, y: number): void;
}

/** Empurrão mínimo para baixo no dash pelo chão, para a física continuar sentindo o piso. */
const FLOOR_CONTACT_SPEED = 12;

/** Cuida da velocidade do jogador e do que ele ainda pode fazer no ar. Não sabe nada de botões nem de desenho. */
export class PlayerMotor {
  velocityX = 0;
  velocityY = 0;
  facing: 1 | -1 = 1;
  private readonly gravity: number;
  private readonly jumpSpeed: number;
  /** Altura que os dois pulos somados alcançam, a partir do chão de onde saiu. */
  private readonly doubleJumpReach: number;
  private takeoffY: number;
  private timeOffFloor = Infinity;
  private timeRising = 0;
  private dashRemaining = 0;
  private dashCooldown = 0;
  private invulnerability = 0;
  private hovering = false;
  private airDashReady = true;
  private airJumpReady = true;
  /** Saiu do chão pulando e ainda não usou o segundo pulo. */
  private owesJump = false;
  private timeOnFloor = Infinity;

  constructor(
    private readonly config: PlayerConfig,
    private readonly body: PhysicsBody,
    /** Parte da espera do dash que sobra com os artefatos. */
    private readonly dashPace: () => number = () => 1,
  ) {
    const height = config.jumpHeight + config.jumpClearance;
    ({ gravity: this.gravity, jumpSpeed: this.jumpSpeed } = jumpPhysics(height, config.timeToApex));
    this.doubleJumpReach = height + config.doubleJumpHeight;
    this.takeoffY = body.y;
  }

  get onFloor(): boolean {
    return this.body.onFloor && this.velocityY >= 0;
  }

  /** No chão, ou acabou de sair da borda (coyote time). */
  get canGroundJump(): boolean {
    return this.timeOffFloor <= this.config.coyoteTime;
  }

  get canAirJump(): boolean {
    return this.airJumpReady;
  }

  /** Acabou de pousar de um pulo simples: o segundo toque chegou só um pouco tarde. */
  get canLateJump(): boolean {
    return this.onFloor && this.owesJump && this.timeOnFloor <= this.config.lateJumpTime;
  }

  get canDash(): boolean {
    return this.dashCooldown <= 0 && (this.onFloor || this.airDashReady);
  }

  get dashWait(): Wait {
    return { left: this.dashCooldown, total: this.config.dash.cooldown * this.dashPace() };
  }

  get isDashing(): boolean {
    return this.dashRemaining > 0;
  }

  get isInvulnerable(): boolean {
    return this.invulnerability > 0;
  }

  /** Vale no passo em que toca o chão, antes de a velocidade zerar. */
  get isHardLanding(): boolean {
    return this.velocityY > this.config.softLandingSpeed;
  }

  /** Primeiro passo da lógica: atualiza os tempos e recarrega o que o chão devolve. */
  sense(dt: number): void {
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.timeRising += dt;
    if (this.onFloor) {
      this.timeOnFloor = this.timeOffFloor > 0 ? 0 : this.timeOnFloor + dt;
      if (this.timeOnFloor > this.config.lateJumpTime) this.owesJump = false;
      this.timeOffFloor = 0;
      this.takeoffY = this.body.y;
      this.airDashReady = true;
      this.airJumpReady = true;
    } else {
      this.timeOffFloor += dt;
    }
  }

  /** Muda a velocidade sem virar o corpo: um golpe no ar não troca de lado no meio. */
  steer(direction: -1 | 0 | 1, dt: number): void {
    const target = direction * this.config.runSpeed;
    const change = (this.onFloor ? this.config.groundAcceleration : this.config.airAcceleration) * dt;
    this.velocityX += Math.min(change, Math.max(-change, target - this.velocityX));
  }

  run(direction: -1 | 0 | 1, dt: number): void {
    this.steer(direction, dt);
    if (direction !== 0) this.facing = direction;
  }

  face(direction: 1 | -1): void {
    this.facing = direction;
  }

  /** Avanço curto na direção do golpe. */
  lunge(speed: number): void {
    this.velocityX = this.facing * speed;
  }

  /** Anda em velocidade exata, sem virar o corpo. */
  slide(speed: number): void {
    this.velocityX = speed;
  }

  /** Empurrão de quem levou um golpe. */
  push(x: number, y: number): void {
    this.velocityX = x;
    this.velocityY = -y;
    this.timeOffFloor = Infinity;
  }

  /** Neste passo, não sobe nem cai. */
  hover(): void {
    this.hovering = true;
  }

  jump(): void {
    this.rise(this.jumpSpeed);
    this.owesJump = true;
  }

  /**
   * Chega sempre à mesma altura, não importa quando o segundo toque vem: se o primeiro pulo
   * foi curto (toque rápido), o segundo sobe mais. Assim ninguém precisa acertar o momento exato.
   */
  airJump(): void {
    this.airJumpReady = false;
    this.owesJump = false;
    const { doubleJumpHeight, doubleJumpMaxRise } = this.config;
    const missing = this.body.y - (this.takeoffY - this.doubleJumpReach);
    const height = Math.min(doubleJumpMaxRise, Math.max(doubleJumpHeight, missing));
    this.rise(Math.sqrt(2 * this.gravity * height));
  }

  /** Soltou o botão no meio da subida: o pulo fica mais baixo. Devolve true quando o corte acontece. */
  cutJump(): boolean {
    if (this.timeRising < this.config.minJumpTime) return false;
    this.velocityY *= this.config.jumpCutMultiplier;
    return true;
  }

  startDash(direction: -1 | 0 | 1): void {
    const { duration, invulnerability, cooldown } = this.config.dash;
    if (direction !== 0) this.facing = direction;
    if (!this.onFloor) this.airDashReady = false;
    this.dashRemaining = duration;
    this.invulnerability = invulnerability;
    this.dashCooldown = cooldown * this.dashPace();
    this.velocityY = 0;
  }

  endDash(): void {
    this.dashRemaining = 0;
    this.velocityX = this.facing * this.config.runSpeed;
  }

  /** Último passo da lógica: entrega a velocidade para a física. */
  apply(dt: number): void {
    if (this.isDashing) this.applyDash(dt);
    else if (this.hovering) this.applyHover();
    else this.applyGravity(dt);
    this.hovering = false;
  }

  private applyDash(dt: number): void {
    const { distance, duration } = this.config.dash;
    // No último passo usa só o tempo que falta, para a distância ser exata.
    const part = Math.min(1, this.dashRemaining / dt);
    this.dashRemaining = Math.max(0, this.dashRemaining - dt);
    this.velocityX = (this.facing * distance * part) / duration;
    this.body.setVelocity(this.velocityX, this.onFloor ? FLOOR_CONTACT_SPEED : 0);
  }

  private applyHover(): void {
    this.velocityY = 0;
    this.body.setVelocity(this.velocityX, this.body.onFloor ? FLOOR_CONTACT_SPEED : 0);
  }

  private applyGravity(dt: number): void {
    if (this.body.onCeiling && this.velocityY < 0) this.velocityY = 0;
    if (this.onFloor) this.velocityY = 0;
    const before = this.velocityY;
    const gravity = before < 0 ? this.gravity : this.gravity * this.config.fallGravityMultiplier;
    this.velocityY = Math.min(before + gravity * dt, this.config.maxFallSpeed);
    // A média entre antes e depois faz o pulo ter exatamente a altura pedida.
    this.body.setVelocity(this.velocityX, (before + this.velocityY) / 2);
  }

  private rise(speed: number): void {
    this.velocityY = -speed;
    this.timeRising = 0;
    this.timeOffFloor = Infinity;
  }
}
