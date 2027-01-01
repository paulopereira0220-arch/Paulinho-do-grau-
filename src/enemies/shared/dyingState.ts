import type { State } from '../../core/state-machine/StateMachine';
import type { SharedBody, SharedStateName } from './types';

/** Se desfaz e some da sala. */
export const dyingState = <E extends SharedBody, N extends string>(): State<E, N | SharedStateName> => ({
  name: 'dying',
  update(enemy, dt) {
    enemy.brake(dt);
    if (enemy.timeInState() >= enemy.config.dyingTime) enemy.vanish();
    return null;
  },
});
