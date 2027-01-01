import type { Hit } from '../../core/combat/CombatSystem';
import { StateMachine } from '../../core/state-machine/StateMachine';
import type { ShieldBearerConfig } from '../../data';
import type { EnemyParts } from '../Enemy';
import { BaseEnemy } from '../shared/BaseEnemy';
import { brokenState } from '../shared/brokenState';
import { dyingState } from '../shared/dyingState';
import { grabbedState } from '../shared/grabbedState';
import { hurtState } from '../shared/hurtState';
import { stunnedState } from '../shared/stunnedState';
import type { SharedStateName } from '../shared/types';
import { BashState } from './states/BashState';
import { GuardState } from './states/GuardState';
import { ThrustState } from './states/ThrustState';
import { TurnState } from './states/TurnState';
import type { ShieldMove, ShieldStateName } from './states/types';

/** Portador de escudo: nada passa pela frente, só o Corte Dimensional. Vira devagar. */
export class ShieldBearer extends BaseEnemy<ShieldBearerConfig, ShieldStateName> {
  /** Golpe que vai dar quando o descanso acabar. */
  move: ShieldMove = 'thrust';
  /** Estocadas já dadas nesta sequência. */
  thrusts = 0;
  protected readonly machine: StateMachine<ShieldBearer, ShieldStateName | SharedStateName>;

  constructor(config: ShieldBearerConfig, parts: EnemyParts) {
    super(config, parts);
    this.machine = new StateMachine<ShieldBearer, ShieldStateName | SharedStateName>(
      this,
      [
        GuardState,
        TurnState,
        ThrustState,
        BashState,
        hurtState<ShieldBearer, ShieldStateName>('turn'),
        stunnedState<ShieldBearer, ShieldStateName>('guard'),
        brokenState<ShieldBearer, ShieldStateName>('guard'),
        grabbedState<ShieldBearer, ShieldStateName>(),
        dyingState<ShieldBearer, ShieldStateName>(),
      ],
      'guard',
    );
  }

  get isPlayerBehind(): boolean {
    return this.playerDx * this.facing < 0;
  }

  /** Longe o bastante para correr, na mesma altura e com chão até lá? */
  get canBash(): boolean {
    const { near, far } = this.config.bashRun;
    const { player, solidAt } = this.parts;
    if (this.move !== 'bash' || this.rest > 0 || !this.isOnScreen || Math.abs(player.y - this.y) > 24) return false;
    if (this.playerDistance < near || this.playerDistance > far) return false;
    for (let x = 16; x < this.playerDistance; x += 8)
      if (!solidAt(this.x + this.facing * x, this.y + 4) || solidAt(this.x + this.facing * x, this.y - 8)) return false;
    return true;
  }

  /** Sorteia o próximo golpe cada vez que volta à guarda. */
  chooseMove(): void {
    const { bashRun, secondThrust } = this.config;
    const luck = this.parts.random();
    if (luck < bashRun.chance) this.move = 'bash';
    else this.move = luck < bashRun.chance + (1 - bashRun.chance) * secondThrust.chance ? 'double' : 'thrust';
  }

  protected override blocks({ direction, strength }: Hit): boolean {
    // Depois da investida, a guarda fica aberta.
    const charging = this.state === 'bash' && this.attackPhase !== 'recovery';
    const shieldUp = charging || this.state === 'guard' || this.state === 'turn' || this.state === 'thrust';
    return shieldUp && strength !== 'dimensional' && direction !== this.facing;
  }
}
