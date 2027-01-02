import type { Hit, HitOutcome } from '../../core/combat/CombatSystem';
import { StateMachine } from '../../core/state-machine/StateMachine';
import type { BellRingerConfig } from '../../data';
import { BOSS_FILMS } from '../../world/bossFilms';
import type { EnemyParts } from '../Enemy';
import { BaseEnemy } from '../shared/BaseEnemy';
import { brokenState } from '../shared/brokenState';
import { dyingState } from '../shared/dyingState';
import { entranceState, lurkingState } from '../shared/entranceStates';
import { hurtState } from '../shared/hurtState';
import { stunnedState } from '../shared/stunnedState';
import type { SharedStateName } from '../shared/types';
import { ChargeState } from './states/ChargeState';
import { DevourState } from './states/DevourState';
import { GeyserState } from './states/GeyserState';
import { HammerState } from './states/HammerState';
import { LeapState } from './states/LeapState';
import { QuakeState } from './states/QuakeState';
import { RakeState } from './states/RakeState';
import { RoarState } from './states/RoarState';
import { StalkState } from './states/StalkState';
import type { RingerMove, RingerStateName } from './states/types';

const NEAR_MOVES: readonly RingerMove[] = ['hammer', 'rake', 'geyser', 'quake'];
const FAR_MOVES: readonly RingerMove[] = ['charge', 'leap', 'geyser', 'quake'];

/** Demônio de Chifres, o minichefe: junta tudo o que os outros inimigos ensinaram. Com metade da vida, fica furioso. */
export class BellRinger extends BaseEnemy<BellRingerConfig, RingerStateName> {
  readonly bossName = 'Demônio de Chifres';
  isEnraged = false;
  /** Em que parte do golpe está, para os que têm várias. */
  step = 0;
  /** Há quanto tempo segura o Paulinho. null = ainda não pegou. */
  holdTime: number | null = null;
  private lastMove: RingerMove | null = null;
  protected readonly machine: StateMachine<BellRinger, RingerStateName | SharedStateName>;

  constructor(config: BellRingerConfig, parts: EnemyParts) {
    super(config, parts);
    this.machine = new StateMachine<BellRinger, RingerStateName | SharedStateName>(
      this,
      [
        StalkState,
        HammerState,
        QuakeState,
        ChargeState,
        RakeState,
        LeapState,
        GeyserState,
        RoarState,
        DevourState,
        lurkingState<BellRinger, RingerStateName>(),
        entranceState<BellRinger, RingerStateName>(BOSS_FILMS.bellRinger, 'stalk'),
        hurtState<BellRinger, RingerStateName>('stalk'),
        stunnedState<BellRinger, RingerStateName>('stalk'),
        brokenState<BellRinger, RingerStateName>('stalk'),
        dyingState<BellRinger, RingerStateName>(),
      ],
      config.dormant ? 'dormant' : 'stalk',
    );
  }

  /** Ainda esperando o Paulinho, ou na cena de entrada. */
  get isAsleep(): boolean {
    return this.state === 'dormant' || this.state === 'waking';
  }

  /** Um golpe de longe também o acorda. */
  override takeHit(hit: Hit): HitOutcome {
    if (this.state === 'dormant') this.machine.change('waking');
    return super.takeHit(hit);
  }

  protected override blocks(): boolean {
    return this.isAsleep;
  }

  /** Grande demais para a mão do Paulinho. */
  override canBeGrabbed(): boolean {
    return false;
  }

  /** De perto usa as garras; de longe, a investida e o salto. Nunca repete o mesmo golpe. */
  chooseMove(): RingerMove | 'roar' {
    const { nearDistance, rage } = this.config;
    if (!this.isEnraged && this.health.current <= this.health.max * rage.below) return 'roar';
    const options = this.playerDistance < nearDistance ? NEAR_MOVES : FAR_MOVES;
    const fresh = options.filter((move) => move !== this.lastMove);
    this.lastMove = fresh[Math.floor(this.parts.random() * fresh.length)] ?? options[0]!;
    return this.lastMove;
  }

  /** Matou o Paulinho: larga o que estiver fazendo e vai buscá-lo. */
  devour(): void {
    if (!this.health.isEmpty) this.machine.change('devour');
  }

  override takeRest(): void {
    super.takeRest();
    if (this.isEnraged) this.rest *= this.config.rage.restScale;
  }

  slam(): void {
    this.parts.bus.emit('enemy:slam', { x: this.x + this.facing * 44, y: this.y });
  }

  /** Pesado demais para um golpe comum interromper. */
  protected override get flinches(): boolean {
    return false;
  }
}
