import type { State } from '../../core/state-machine/StateMachine';
import type { SharedBody, SharedStateName } from './types';

/** Atordoado: teve o golpe aparado, errou um mergulho ou bateu na parede. */
export const stunnedState = <E extends SharedBody, N extends string>(rest: N): State<E, N | SharedStateName> => ({
  name: 'stunned',
  update(enemy, dt) {
    enemy.brake(dt);
    return enemy.countStun(dt) ? rest : null;
  },
});
