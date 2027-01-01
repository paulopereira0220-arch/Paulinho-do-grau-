import { StateMachine } from '../../core/state-machine/StateMachine';
import type { ImpConfig } from '../../data';
import type { EnemyParts } from '../Enemy';
import { BaseEnemy } from '../shared/BaseEnemy';
import { brokenState } from '../shared/brokenState';
import { dyingState } from '../shared/dyingState';
import { grabbedState } from '../shared/grabbedState';
import { hurtState } from '../shared/hurtState';
import type { PackMember } from '../shared/Pack';
import { stunnedState } from '../shared/stunnedState';
import type { SharedStateName } from '../shared/types';
import { DiveState } from './states/DiveState';
import { HoverState } from './states/HoverState';
import { LaughState } from './states/LaughState';
import { ProwlState } from './states/ProwlState';
import { PunchState } from './states/PunchState';
import { PyreState } from './states/PyreState';
import { ScaredState } from './states/ScaredState';
import { SmashState } from './states/SmashState';
import { SpinState } from './states/SpinState';
import { SpitState } from './states/SpitState';
import { VolleyState } from './states/VolleyState';
import type { ImpPlan, ImpStateName } from './states/types';

/** Diabrete de Cinza: um inimigo só, que anda ou voa e troca de modo durante a luta. */
export class Imp extends BaseEnemy<ImpConfig, ImpStateName> implements PackMember {
  /** O que pretende fazer agora que tem a vez de atacar. */
  plan: ImpPlan | null = null;
  planTime = 0;
  farTime = 0;
  spitCooldown = 0;
  /** Faz cada um rondar num ritmo, para não andarem juntos. */
  readonly rhythm: number;
  protected readonly machine: StateMachine<Imp, ImpStateName | SharedStateName>;

  constructor(config: ImpConfig, parts: EnemyParts, startsFlying: boolean) {
    super(config, parts);
    this.rhythm = parts.random() * 6;
    this.spitCooldown = parts.random() * config.spit.cooldown;
    parts.pack.join(this);
    this.machine = new StateMachine<Imp, ImpStateName | SharedStateName>(
      this,
      [
        ProwlState,
        HoverState,
        PunchState,
        SpitState,
        VolleyState,
        PyreState,
        SmashState,
        SpinState,
        DiveState,
        LaughState,
        ScaredState,
        hurtState<Imp, ImpStateName>('prowl'),
        stunnedState<Imp, ImpStateName>('prowl'),
        brokenState<Imp, ImpStateName>('prowl'),
        grabbedState<Imp, ImpStateName>(),
        dyingState<Imp, ImpStateName>(),
      ],
      startsFlying ? 'hover' : 'prowl',
    );
  }

  get isFlying(): boolean {
    return this.motor.flying;
  }

  override fixedUpdate(dt: number): void {
    this.spitCooldown = Math.max(0, this.spitCooldown - dt);
    super.fixedUpdate(dt);
  }

  /** Decide o ataque quando chega a sua vez. Devolve false se ainda não pode. */
  choosePlan(): boolean {
    const { spit } = this.config;
    if (this.plan) return true;
    if (this.rest > 0 || !this.isOnScreen || !this.parts.pack.engage(this)) return false;
    const distance = this.playerDistance;
    const canSpit =
      this.spitCooldown <= 0 && this.seesPlayer() && distance > spit.minDistance && distance < spit.maxDistance;
    const wantsSpit = canSpit && this.parts.random() < spit.chance && this.parts.pack.aim(this);
    this.plan = wantsSpit ? this.pickShot() : this.pickBlow();
    this.planTime = 0;
    return true;
  }

  /** Atira na direção do jogador. */
  shoot(turn = 0): void {
    const { player, projectiles } = this.parts;
    const { shotFrom } = this.config;
    const target = { x: player.x, y: player.y - 20 };
    projectiles.shoot(this, this.x + this.facing * shotFrom.x, this.y + shotFrom.y, target, turn);
  }

  /** O salto cairia em chão firme, na mesma altura e sem parede no caminho? */
  canSmash(): boolean {
    const { near, far } = this.config.smashJump;
    const { player, solidAt } = this.parts;
    const distance = this.playerDistance;
    if (distance < near || distance > far || Math.abs(player.y - this.y) > 70) return false;
    return solidAt(player.x, this.y + 4) && !solidAt(player.x, this.y - 8) && this.seesPlayer();
  }

  /** Passa a vez para os companheiros e descansa. */
  dropPlan(): void {
    this.plan = null;
    this.parts.pack.release(this);
    this.takeRest();
  }

  /** Distância que mantém enquanto ronda: recua se está perto, avança se está longe. */
  ringDirection(): -1 | 0 | 1 {
    const { near, far } = this.config.ring;
    const toPlayer = this.playerDx < 0 ? -1 : 1;
    const crowd = this.parts.pack.crowding(this, 32);
    if (crowd) return crowd;
    if (this.playerDistance < near) return toPlayer === 1 ? -1 : 1;
    if (this.playerDistance > far) return toPlayer;
    const pace = Math.sin(this.timeInState() * 1.4 + this.rhythm);
    return Math.abs(pace) < 0.35 ? 0 : pace < 0 ? -1 : 1;
  }

  /** Há caminho livre até o jogador, sem plataforma ou parede no meio? */
  seesPlayer(): boolean {
    const { player, solidAt } = this.parts;
    const [fromX, fromY] = [this.x, this.y + this.config.shotFrom.y];
    const [dx, dy] = [player.x - fromX, player.y - 20 - fromY];
    const steps = Math.ceil(Math.hypot(dx, dy) / 8);
    for (let i = 1; i < steps; i++) if (solidAt(fromX + (dx * i) / steps, fromY + (dy * i) / steps)) return false;
    return true;
  }

  /** Há uma plataforma na frente que dá para passar por cima? As paredes da sala não contam. */
  hasLedgeAhead(direction: number): boolean {
    const front = this.x + Math.sign(direction) * (this.config.body.width / 2 + 5);
    const { solidAt } = this.parts;
    const blocked = solidAt(front, this.y - 1) || solidAt(front, this.y - 13) || solidAt(front, this.y - 25);
    return blocked && !solidAt(front, this.y - 90);
  }

  /** Altura do chão mais próximo embaixo dele. */
  floorBelow(): number {
    return this.floorUnder(this.x, this.y);
  }

  floorUnder(x: number, from: number): number {
    let y = Math.floor(from / 8) * 8;
    for (let i = 0; i < 60 && !this.parts.solidAt(x, y); i++) y += 8;
    return y;
  }

  scare(): void {
    if (this.state === 'prowl' || this.state === 'hover') this.machine.change('scared');
  }

  private pickShot(): ImpPlan {
    const { volley, pyre } = this.config;
    const luck = this.parts.random();
    if (luck < volley.chance) return 'volley';
    return luck < volley.chance + pyre.chance ? 'pyre' : 'spit';
  }

  private pickBlow(): ImpPlan {
    if (this.isFlying) return 'melee';
    const { smashJump, spinMove } = this.config;
    const luck = this.parts.random();
    if (luck < smashJump.chance) return 'smash';
    return luck < smashJump.chance + spinMove.chance ? 'spin' : 'melee';
  }

  protected override force(name: SharedStateName): void {
    // Qualquer golpe derruba quem está voando.
    this.motor.flying = false;
    super.force(name);
    this.dropPlan();
  }

  protected override onDeath(): void {
    this.parts.pack.leave(this);
  }
}
