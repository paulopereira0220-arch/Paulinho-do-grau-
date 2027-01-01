import type { State } from '../../core/state-machine/StateMachine';
import type { SharedBody, SharedStateName } from './types';

/** Postura quebrada: pode ser executado até se recompor. */
export const brokenState = <E extends SharedBody, N extends string>(rest: N): State<E, N | SharedStateName> => ({
  name: 'broken',
  update(enemy, dt) {
    enemy.brake(dt);
    return enemy.timeInState() >= enemy.config.brokenTime ? rest : null;
  },
  exit(enemy) {
    enemy.recoverPosture();
  },
});
