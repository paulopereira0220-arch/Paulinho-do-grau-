import type { State } from '../../core/state-machine/StateMachine';
import type { SharedBody, SharedStateName } from './types';

/** Nas mãos do Paulinho: não faz mais nada até a última pancada. */
export const grabbedState = <E extends SharedBody, N extends string>(): State<E, N | SharedStateName> => ({
  name: 'grabbed',
  update(enemy, dt) {
    enemy.walkToHold(dt);
    return null;
  },
});
