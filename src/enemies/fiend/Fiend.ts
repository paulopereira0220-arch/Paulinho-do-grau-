import type { Hit, HitOutcome } from '../../core/combat/CombatSystem';
import type { GrabShape } from '../../core/combat/grabScript';
import { StateMachine } from '../../core/state-machine/StateMachine';
import type { FiendConfig, FiendMove } from '../../data';
import type { EnemyParts } from '../Enemy';
import { BaseEnemy } from '../shared/BaseEnemy';
import { brokenState } from '../shared/brokenState';
import { dyingState } from '../shared/dyingState';
import { grabbedState } from '../shared/grabbedState';
import { hurtState } from '../shared/hurtState';
import type { GeyserLook } from '../projectiles/Projectile';
import type { PackMember } from '../shared/Pack';
import { stunnedState } from '../shared/stunnedState';
import type { SharedStateName } from '../shared/types';
import { BurrowState } from './states/BurrowState';
import { CastState } from './states/CastState';
import { DormantState } from './states/DormantState';
import { HoverState } from './states/HoverState';
import { PounceState } from './states/PounceState';
import { RushState } from './states/RushState';
import { StalkState } from './states/StalkState';
import { StrikeState } from './states/StrikeState';
import { SwoopState } from './states/SwoopState';
import type { FiendState, FiendStateName } from './states/types';
import { WakingState } from './states/WakingState';

/** Diferença de altura em que ainda vale a pena dar um golpe de corpo. */
const SAME_FLOOR = 70;
/** Uma investida ou um salto precisam do mesmo chão. */
const LEVEL = 24;
/** Quanto o Paulinho pode estar acima ou abaixo de quem mergulha. */
const SWOOP_ABOVE = 40;
const SWOOP_BELOW = 170;

/**
 * Monstros do Vale do Enxofre e do Vômito do Belzebu. Um código só para todos: os golpes de cada um são uma lista no seu arquivo
 * (data/enemies), e cada golpe usa um dos estados em `states/`.
 */
export class Fiend extends BaseEnemy<FiendConfig, FiendStateName> implements PackMember {
  move: FiendMove;
  /** Em que parte do golpe está, para os que têm várias. */
  step = 0;
  /** Tempo contado pelo próprio golpe. */
  clock = 0;
  /** Debaixo da terra: ninguém vê nem acerta. */
  isBuried = false;
  /** Onde a donzela de ferro ficou, depois de aberta. null = ainda fechada, ou não tem. */
  shell: { x: number; y: number } | null = null;
  protected readonly machine: StateMachine<Fiend, FiendStateName | SharedStateName>;

  /** Do que são as colunas que ele faz sair do chão. */
  protected readonly spoutLook: GeyserLook = 'acid';

  /** `extra` são os estados só de quem herda dele, como o rugido da chefe. */
  constructor(config: FiendConfig, parts: EnemyParts, extra: readonly FiendState[] = []) {
    super(config, parts);
    this.move = config.moves[0]!;
    parts.pack.join(this);
    this.machine = new StateMachine<Fiend, FiendStateName | SharedStateName>(
      this,
      [
        config.flight ? HoverState : StalkState,
        StrikeState,
        CastState,
        PounceState,
        RushState,
        BurrowState,
        SwoopState,
        DormantState,
        WakingState,
        ...extra,
        hurtState<Fiend, FiendStateName>('stalk'),
        stunnedState<Fiend, FiendStateName>('stalk'),
        brokenState<Fiend, FiendStateName>('stalk'),
        grabbedState<Fiend, FiendStateName>(),
        dyingState<Fiend, FiendStateName>(),
      ],
      config.dormant ? 'dormant' : 'stalk',
    );
  }

  override get grabShape(): GrabShape {
    return this.config.grab;
  }

  /** Barra amarela, de 0 a 1: cheia, ele cede à mão do Paulinho. Quebrar a postura também enche. null = nunca cede. */
  get grabReady(): number | null {
    const { below } = this.config.grab;
    if (below === 0) return null;
    if (this.state === 'broken') return 1;
    const { current, max } = this.health;
    return current <= max * below ? 1 : (max - current) / (max * (1 - below));
  }

  get isWeak(): boolean {
    return this.grabReady === 1;
  }

  get isAsleep(): boolean {
    return this.state === 'dormant' || this.state === 'waking';
  }

  /** No ar por vontade própria, batendo as asas, não está caindo. */
  override get isAirborne(): boolean {
    return !this.motor.flying && super.isAirborne;
  }

  override brake(dt: number): void {
    if (this.motor.flying) this.motor.fly(0, 0, dt);
    else super.brake(dt);
  }

  override canBeGrabbed(floor: number): boolean {
    return this.isWeak && !this.isAsleep && !this.isBuried && super.canBeGrabbed(floor);
  }

  override takeHit(hit: Hit): HitOutcome {
    if (this.isBuried) return 'ignored';
    if (this.state === 'dormant') this.machine.change('waking');
    return super.takeHit(hit);
  }

  /** Companheiro morto não assusta monstro deste tamanho. */
  scare(): void {}

  /** Sorteia um golpe que sirva para esta distância. Evita repetir o último. */
  chooseMove(): FiendStateName | null {
    if (this.rest > 0 || !this.isOnScreen) return null;
    const fits = this.config.moves.filter((move) => this.fits(move));
    const fresh = fits.filter((move) => move !== this.move);
    const options = fresh.length > 0 ? fresh : fits;
    if (options.length === 0 || !this.parts.pack.engage(this)) return null;
    let luck = this.parts.random() * options.reduce((sum, { weight }) => sum + weight, 0);
    const chosen = options.find(({ weight }) => (luck -= weight) < 0) ?? options[0]!;
    if (chosen.shots && !this.parts.pack.aim(this)) return null;
    this.move = chosen;
    return chosen.kind;
  }

  /** Com que velocidade avança na hora da pancada. */
  get lunge(): number {
    return this.move.attack.lunge;
  }

  /** Acabou o golpe, ou foi interrompido: passa a vez e descansa. */
  rested(): void {
    this.endAttack();
    this.parts.pack.release(this);
    this.takeRest();
  }

  slam(distance = this.move.ember.x, small = false): void {
    this.parts.bus.emit('enemy:slam', { x: this.x + this.facing * distance, y: this.y, small });
  }

  /** Solta o que o golpe tem além da pancada: onda, tiros ou colunas de ácido. */
  release(): void {
    const { quake, shots, spout } = this.move;
    const { projectiles, player } = this.parts;
    if (quake) projectiles.quake(this, this.x + this.facing * quake.from, this.y);
    if (shots) {
      const target = { x: player.x, y: player.y - 20 };
      const from = { x: this.x + this.facing * shots.x, y: this.y + shots.y };
      for (let i = 0; i < shots.count; i++)
        projectiles.shoot(this, from.x, from.y, target, (i - (shots.count - 1) / 2) * shots.spread, shots.look);
    }
    if (spout) {
      for (let i = 0; i < spout.count; i++) {
        const x = this.x + this.facing * (spout.from + i * spout.spacing);
        projectiles.erupt(this, x, this.y, i * spout.every, { damage: spout.damage, look: this.spoutLook });
      }
    }
  }

  protected override blocks(): boolean {
    return this.isAsleep;
  }

  /** Quem voa aguenta um golpe no ar; aparado, quebrado ou agarrado, despenca. */
  protected override force(name: SharedStateName): void {
    if (name !== 'hurt') this.motor.flying = false;
    super.force(name);
  }

  protected override get flinches(): boolean {
    return !this.config.steady && this.attackPhase === null;
  }

  /** Mesmo sem recuar com golpes comuns, sente o gelo e as raízes como qualquer monstro. */
  protected override get isMinor(): boolean {
    return true;
  }

  protected override onDeath(): void {
    this.parts.pack.leave(this);
  }

  protected fits({ kind, near, far }: FiendMove): boolean {
    const distance = this.playerDistance;
    if (distance < near || distance > far) return false;
    const height = Math.abs(this.parts.player.y - this.y);
    if (kind === 'cast') return true;
    if (kind === 'swoop') {
      const drop = this.parts.player.y - this.y;
      return drop > -SWOOP_ABOVE && drop < SWOOP_BELOW && this.hasSight(-this.config.body.height / 2);
    }
    if (kind === 'strike') return height < SAME_FLOOR;
    return height < LEVEL && this.hasPathTo(this.parts.player.x);
  }

  /** Chão inteiro e sem parede daqui até lá? */
  private hasPathTo(x: number): boolean {
    const { solidAt } = this.parts;
    const side = Math.sign(x - this.x);
    for (let d = 16; d < Math.abs(x - this.x); d += 12)
      if (!solidAt(this.x + side * d, this.y + 4) || solidAt(this.x + side * d, this.y - 8)) return false;
    return true;
  }
}
