import type { State } from '../../core/state-machine/StateMachine';
import type { SharedBody, SharedStateName } from './types';

/** Cambaleia um instante. Quem voava cai antes de voltar a lutar. */
export const hurtState = <E extends SharedBody, N extends string>(rest: N): State<E, N | SharedStateName> => ({
  name: 'hurt',
  update(enemy, dt) {
    enemy.brake(dt);
    return enemy.timeInState() >= enemy.config.hurtTime && !enemy.isAirborne ? rest : null;
  },
});
