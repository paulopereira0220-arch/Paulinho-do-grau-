import type { BeelzebubConfig, FiendMove } from '../../data';
import type { EnemyParts } from '../Enemy';
import { Beelzebub } from './Beelzebub';
import { HangingCastState } from './states/HangingCastState';
import { PlungeState } from './states/PlungeState';
import { SweepState } from './states/SweepState';

/** Segunda forma: a mosca gigante. Cospe, explode, atravessa a arena, despenca e chama chuva de sangue. */
export class BeelzebubFly extends Beelzebub {
  readonly bossName = 'Belzebu, a Mosca';
  /** Quantas vezes já atravessou a arena neste golpe. */
  passes = 0;

  constructor(plan: BeelzebubConfig, parts: EnemyParts) {
    super(plan, parts, [HangingCastState, SweepState, PlungeState]);
    this.facePlayer();
  }

  protected override fits(move: FiendMove): boolean {
    if (move.kind !== 'sweep' && move.kind !== 'plunge') return super.fits(move);
    return this.playerDistance >= move.near && this.playerDistance <= move.far;
  }
}
