import { grabGap } from '../core/combat/grabScript';
import { AttackTimeline, type AttackPhase } from '../core/combat/AttackTimeline';
import {
  attackArea,
  type Captive,
  type Combatant,
  type CombatSystem,
  type HitStrength,
  type Swing,
} from '../core/combat/CombatSystem';
import type { ArtifactPowers } from '../artifacts/ArtifactPowers';
import type { AttackConfig, BowConfig, CombatConfig, PlayerConfig, SwordConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import type { Vitals } from '../services/Vitals';
import type { BlessingPowers } from '../blessings/BlessingPowers';
import type { Arrows } from '../weapons/Arrows';
import type { Specials } from '../weapons/Specials';
import type { SwordPowers } from '../weapons/SwordPowers';
import type { PlayerMotor } from './PlayerMotor';
import { NO_WAIT, type Wait } from './waits';

export type PlayerAttackName = 'attack1' | 'attack2' | 'attack3' | 'airAttack' | 'dimensional' | 'execute';
/** O que o desenho mostra enquanto uma ação acontece. */
export type PlayerActionName = PlayerAttackName | 'parry' | 'shoot';

export interface PlayerAction {
  name: PlayerActionName;
  /** Pose do golpe especial desta espada. */
  pose: SwordConfig['special']['pose'] | null;
  phase: AttackPhase;
  /** De 0 a 1 dentro da fase. */
  progress: number;
}

/** A cena do agarrão. Sem `captive`, a mão fechou no vazio. */
export interface Grab {
  time: number;
  readonly captive: Captive | null;
}

/** Da cabeça até o meio do corpo de quem está caído. */
const FACE_DISTANCE = 30;

/** Tempo na pose depois de lançar o golpe especial. */
const CAST_TIME = 0.12;

const COMBO_NAMES = ['attack1', 'attack2', 'attack3'] as const;

/** Golpes, aparo e invencibilidade do jogador. */
export class PlayerCombat {
  private timeline: AttackTimeline | null = null;
  private swing: Swing | null = null;
  private actionName: PlayerActionName | null = null;
  private comboStep = 0;
  private comboTimer = 0;
  private safeTime = 0;
  private grabbing: Grab | null = null;
  private grabCooldown = 0;
  private shotCooldown = 0;
  /** Para onde a flecha vai sair, em radianos: negativo sobe. */
  aim = 0;
  /** Espada da loja cujo golpe especial está sendo preparado. */
  private casting: SwordConfig | null = null;

  constructor(
    readonly config: CombatConfig,
    readonly vitals: Vitals,
    private readonly system: CombatSystem,
    private readonly owner: Combatant,
    private readonly motor: PlayerMotor,
    private readonly body: PlayerConfig['body'],
    private readonly bus: EventBus,
    readonly sword: () => SwordConfig,
    private readonly powers: SwordPowers,
    private readonly specials: Specials,
    private readonly blessings: BlessingPowers,
    private readonly artifacts: ArtifactPowers,
    private readonly bow: () => BowConfig | null,
    private readonly arrows: Arrows,
  ) {}

  get action(): PlayerAction | null {
    if (!this.timeline || !this.actionName) return null;
    const { phase, phaseProgress: progress } = this.timeline;
    return { name: this.actionName, pose: this.casting?.special.pose ?? null, phase, progress };
  }

  /** Quanto falta para a ação atual terminar. */
  get wait(): Wait {
    return this.timeline ? { left: this.timeline.remaining, total: this.timeline.total } : NO_WAIT;
  }

  get phase(): AttackPhase {
    return this.timeline?.phase ?? 'recovery';
  }

  get recoveryProgress(): number {
    return this.timeline?.recoveryProgress ?? 1;
  }

  get isDone(): boolean {
    return this.timeline?.isDone ?? true;
  }

  get lungeSpeed(): number {
    return this.swing?.attack.lunge ?? 0;
  }

  get isInvulnerable(): boolean {
    return this.safeTime > 0 || this.vitals.debugInvincible;
  }

  /** Dentro da janela em que um golpe recebido é aparado. */
  get isParrying(): boolean {
    return this.actionName === 'parry' && this.phase === 'active';
  }

  get grab(): Readonly<Grab> | null {
    return this.grabbing;
  }

  get canGrab(): boolean {
    return this.grabCooldown <= 0;
  }

  /** Durante a cena a espera fica cheia; depois ela corre. */
  get grabWait(): Wait {
    const cooldown = this.config.grab.cooldown * this.artifacts.grabPace;
    return { left: this.grabbing?.captive ? cooldown : this.grabCooldown, total: cooldown };
  }

  get canShoot(): boolean {
    return this.bow() !== null && this.shotCooldown <= 0;
  }

  get shotWait(): Wait {
    return { left: this.shotCooldown, total: this.bow()?.cooldown ?? 1 };
  }

  get canContinueCombo(): boolean {
    return this.comboStep > 0;
  }

  sense(dt: number): void {
    this.safeTime = Math.max(0, this.safeTime - dt);
    this.grabCooldown = Math.max(0, this.grabCooldown - dt);
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    // O tempo do combo só corre quando nenhum golpe está em andamento.
    if (this.timeline) return;
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer === 0) this.comboStep = 0;
  }

  protect(seconds: number): void {
    this.safeTime = Math.max(this.safeTime, seconds);
  }

  beginCombo(): void {
    const { combo, comboWindow } = this.config.sword;
    const index = this.comboStep;
    const attack = combo[index]!;
    this.comboStep = (index + 1) % combo.length;
    this.comboTimer = comboWindow;
    this.begin(COMBO_NAMES[index]!, this.armed(attack), index === combo.length - 1 ? 'heavy' : 'light');
  }

  beginAir(): void {
    this.begin('airAttack', this.armed(this.config.sword.air), 'light');
  }

  /** O golpe especial é o da espada na mão. Devolve a preparação e o alcance, para o desenho. */
  beginDimensional(): { seconds: number; range: number } {
    const sword = this.sword();
    const { pattern, windup, recovery, width } = sword.special;
    if (pattern === 'rift') {
      const { attack } = this.config.dimensional;
      this.begin('dimensional', attack, 'dimensional', true);
      return { seconds: attack.windup, range: attack.range };
    }
    this.actionName = 'dimensional';
    this.casting = sword;
    this.timeline = new AttackTimeline({ windup, active: CAST_TIME, recovery });
    return { seconds: windup, range: width };
  }

  beginExecution(): void {
    const { attack } = this.config.execution;
    this.begin('execute', attack, 'execution');
    this.protect(attack.windup + attack.active + attack.recovery);
  }

  beginParry(): void {
    const { window, recovery } = this.config.parry;
    this.actionName = 'parry';
    this.timeline = new AttackTimeline({ windup: 0, active: window, recovery });
  }

  beginShot(): void {
    const { windup, active, recovery } = this.config.bow;
    this.actionName = 'shoot';
    this.timeline = new AttackTimeline({ windup, active, recovery });
    this.takeAim();
  }

  private takeAim(): void {
    this.aim = this.arrows.aim(this.owner.x, this.owner.y - this.config.bow.height, this.motor.facing);
  }

  private loose(): void {
    const bow = this.bow();
    if (!bow) return;
    this.takeAim();
    // Sai do meio do corpo: assim pega quem está colado, e a mão não atira de dentro da parede.
    this.arrows.shoot(bow, this.owner.x, this.owner.y - this.config.bow.height, this.motor.facing, this.aim);
    this.shotCooldown = bow.cooldown;
  }

  findExecutable(): Combatant | null {
    return this.system.findExecutable(this.owner, this.config.execution.reach);
  }

  /** Estica a mão. Se pegar alguém, ninguém acerta o jogador até a cena acabar. */
  beginGrab(): Captive | null {
    const { reach, behindReach, distance, time, safeTime } = this.config.grab;
    const { x, y } = this.owner;
    const captive = this.system.findCaptive(this.owner, this.motor.facing, reach, behindReach);
    this.grabbing = { time: 0, captive };
    if (!captive) return null;
    this.motor.face(captive.x < x ? -1 : 1);
    captive.hold(x + this.motor.facing * (distance + grabGap(captive.grabShape)), y);
    this.protect(time + safeTime);
    return captive;
  }

  /** Avança a cena e avisa do corte e de cada pancada. Devolve true quando acaba. */
  advanceGrab(dt: number): boolean {
    const grab = this.grabbing;
    if (!grab) return true;
    const { missTime, cutAt, slams, time } = this.config.grab;
    const before = grab.time;
    grab.time += dt;
    const { captive } = grab;
    if (!captive) return grab.time >= missTime;
    const direction = this.motor.facing;
    const passed = (at: number) => before < at && grab.time >= at;
    if (passed(cutAt)) this.bus.emit('grab:cut', { x: captive.x, y: captive.y, direction });
    slams.forEach((at, index) => {
      if (!passed(at)) return;
      const last = index === slams.length - 1;
      this.bus.emit('grab:slam', {
        x: captive.x - direction * (FACE_DISTANCE + grabGap(captive.grabShape)),
        y: captive.y,
        direction,
        last,
      });
      if (last) captive.finish(direction);
    });
    return grab.time >= time;
  }

  /** Solta a mão. Quem já estava preso não escapa, mesmo que a cena seja interrompida. */
  endGrab(): void {
    const captive = this.grabbing?.captive;
    this.grabbing = null;
    if (!captive) return;
    captive.finish(this.motor.facing);
    this.grabCooldown = this.config.grab.cooldown * this.artifacts.grabPace;
  }

  /** Avança o golpe e machuca quem estiver na frente. Devolve true no passo em que o golpe sai. */
  advance(dt: number): boolean {
    if (!this.timeline) return false;
    const before = this.timeline.phase;
    this.timeline.advance(dt);
    const released = before === 'windup' && this.timeline.phase === 'active';
    if (released && this.casting) this.specials.cast(this.casting, this.owner, this.motor.facing);
    if (this.actionName === 'shoot') {
      if (released) this.loose();
      else if (before === 'windup') this.takeAim();
      return released;
    }
    if (released) this.stirBlessings();
    if (this.swing && this.timeline.phase === 'active') {
      const { x, y } = this.owner;
      if (released) {
        const name = this.actionName as PlayerAttackName;
        this.bus.emit('player:attack', { name, x, y, facing: this.motor.facing, range: this.swing.attack.range });
      }
      const area = attackArea(this.swing.attack, x, y, this.body.width, this.motor.facing);
      const damaged = this.system.strike(this.swing, area);
      const usedSword = this.swing.strength === 'light' || this.swing.strength === 'heavy';
      if (damaged > 0 && usedSword)
        this.vitals.gainFervor(
          damaged * this.config.sword.fervorPerHit * this.powers.fervorScale * this.artifacts.fervorScale,
        );
      if (damaged > 0 && this.swing.strength === 'execution') this.blessings.onExecute();
    }
    return released;
  }

  /** Bênçãos que acordam com o golpe. */
  private stirBlessings(): void {
    const { facing } = this.motor;
    if (this.actionName === 'attack3') this.blessings.onThirdHit(facing);
    if (this.actionName !== 'dimensional') return;
    this.blessings.onCut(facing, this.casting?.special.width ?? this.config.dimensional.attack.range);
  }

  end(): void {
    this.timeline = null;
    this.swing = null;
    this.actionName = null;
    this.casting = null;
  }

  /** O mesmo golpe, com a força, o alcance e o peso da espada na mão. */
  private armed(attack: AttackConfig): AttackConfig {
    const { damage, posture, reach, pace } = this.sword();
    return {
      ...attack,
      damage: Math.round(attack.damage * damage),
      posture: attack.posture * posture,
      range: attack.range + reach,
      windup: attack.windup * pace,
      recovery: attack.recovery * pace,
    };
  }

  resetCombo(): void {
    this.comboStep = 0;
  }

  private begin(name: PlayerAttackName, attack: AttackConfig, strength: HitStrength, critical = false): void {
    this.actionName = name;
    this.timeline = new AttackTimeline(attack);
    const bySword = strength === 'light' || strength === 'heavy';
    this.swing = {
      attacker: this.owner,
      attack,
      strength,
      critical: critical || (bySword && this.powers.rollCritical()),
      direction: this.motor.facing,
      struck: new Set(),
      onDamaged: (target, amount) => this.powers.touch(target, amount),
    };
  }
}
