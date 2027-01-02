import type { State } from '../../../core/state-machine/StateMachine';
import type { FiendStateName } from '../../fiend/states/types';
import type { SharedStateName } from '../../shared/types';

/** Estado de uma das formas do Belzebu. */
export type LordState<Form> = State<Form, FiendStateName | SharedStateName>;
