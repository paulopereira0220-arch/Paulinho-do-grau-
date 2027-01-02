import type { State } from '../../../core/state-machine/StateMachine';
import type { FiendMove } from '../../../data';
import type { SharedStateName } from '../../shared/types';
import type { Fiend } from '../Fiend';

export type FiendStateName = 'stalk' | 'dormant' | 'waking' | 'roar' | 'devour' | 'change' | FiendMove['kind'];
export type FiendState = State<Fiend, FiendStateName | SharedStateName>;
