import { StateMachine } from '../../core/state-machine/StateMachine';
import type { BellRingerConfig } from '../../data';
import type { EnemyParts } from '../Enemy';
import { BaseEnemy } from '../shared/BaseEnemy';
import { brokenState } from '../shared/brokenState';
import { dyingState } from '../shared/dyingState';
import { hurtState } from '../shared/hurtState';
import { stunnedState } from '../shared/stunnedState';
import type { SharedStateName } from '../shared/types';
import { ChargeState } from './states/ChargeState';
import { HammerState } from './states/HammerState';
import { QuakeState } from './states/QuakeState';
import { StalkState } from './states/StalkState';
import type { RingerMove, RingerStateName } from './states/types';

/** Sineiro caído, o minichefe: junta tudo o que os outros inimigos ensinaram. */
export class BellRinger extends BaseEnemy<BellRingerConfig, RingerStateName> {
  readonly bossName = 'Demônio de Chifres';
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
        hurtState<BellRinger, RingerStateName>('stalk'),
        stunnedState<BellRinger, RingerStateName>('stalk'),
        brokenState<BellRinger, RingerStateName>('stalk'),
        dyingState<BellRinger, RingerStateName>(),
      ],
      'stalk',
    );
  }

  /** De perto prefere o martelo; de longe, a investida. Nunca repete o mesmo golpe. */
  chooseMove(): RingerMove {
    const near = this.playerDistance < this.config.nearDistance;
    const options = (near ? ['hammer', 'quake'] : ['charge', 'quake']) as RingerMove[];
    const fresh = options.filter((move) => move !== this.lastMove);
    this.lastMove = fresh[Math.floor(this.parts.random() * fresh.length)] ?? options[0]!;
    return this.lastMove;
  }

  slam(): void {
    this.parts.bus.emit('enemy:slam', { x: this.x + this.facing * 44, y: this.y });
  }

  /** Pesado demais para um golpe comum interromper. */
  protected override get flinches(): boolean {
    return false;
  }
}
