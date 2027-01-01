import type { State } from '../../../core/state-machine/StateMachine';
import type { SharedStateName } from '../../shared/types';
import type { Imp } from '../Imp';

/** O que pretende fazer com a sua vez de atacar. */
export type ImpPlan = 'melee' | 'smash' | 'spin' | 'spit' | 'volley' | 'pyre';
export type ImpStateName = 'prowl' | 'hover' | 'punch' | 'dive' | 'laugh' | 'scared' | Exclude<ImpPlan, 'melee'>;
export type ImpState = State<Imp, ImpStateName | SharedStateName>;
