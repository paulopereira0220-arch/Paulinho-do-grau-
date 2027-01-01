import type { State } from '../../../core/state-machine/StateMachine';
import type { SharedStateName } from '../../shared/types';
import type { Imp } from '../Imp';

export type ImpStateName = 'prowl' | 'hover' | 'punch' | 'spit' | 'dive' | 'laugh' | 'scared';
export type ImpState = State<Imp, ImpStateName | SharedStateName>;
