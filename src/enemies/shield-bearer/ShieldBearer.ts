import type { Hit } from '../../core/combat/CombatSystem';
import { StateMachine } from '../../core/state-machine/StateMachine';
import type { ShieldBearerConfig } from '../../data';
import type { EnemyParts } from '../Enemy';
import { BaseEnemy } from '../shared/BaseEnemy';
import { brokenState } from '../shared/brokenState';
import { dyingState } from '../shared/dyingState';
import { hurtState } from '../shared/hurtState';
import { stunnedState } from '../shared/stunnedState';
import type { SharedStateName } from '../shared/types';
import { GuardState } from './states/GuardState';
import { ThrustState } from './states/ThrustState';
import { TurnState } from './states/TurnState';
import type { ShieldStateName } from './states/types';

/** Portador de escudo: nada passa pela frente, só o Corte Dimensional. Vira devagar. */
export class ShieldBearer extends BaseEnemy<ShieldBearerConfig, ShieldStateName> {
  protected readonly machine: StateMachine<ShieldBearer, ShieldStateName | SharedStateName>;

  constructor(config: ShieldBearerConfig, parts: EnemyParts) {
    super(config, parts);
    this.machine = new StateMachine<ShieldBearer, ShieldStateName | SharedStateName>(
      this,
      [
        GuardState,
        TurnState,
        ThrustState,
        hurtState<ShieldBearer, ShieldStateName>('turn'),
        stunnedState<ShieldBearer, ShieldStateName>('guard'),
        brokenState<ShieldBearer, ShieldStateName>('guard'),
        dyingState<ShieldBearer, ShieldStateName>(),
      ],
      'guard',
    );
  }

  get isPlayerBehind(): boolean {
    return this.playerDx * this.facing < 0;
  }

  protected override blocks({ direction, strength }: Hit): boolean {
    const shieldUp = this.state === 'guard' || this.state === 'turn' || this.state === 'thrust';
    return shieldUp && strength !== 'dimensional' && direction !== this.facing;
  }
}
