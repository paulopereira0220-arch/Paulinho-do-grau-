import type { State } from '../../../core/state-machine/StateMachine';
import type { SharedStateName } from '../../shared/types';
import type { ShieldBearer } from '../ShieldBearer';

export type ShieldStateName = 'guard' | 'turn' | 'thrust';
export type ShieldState = State<ShieldBearer, ShieldStateName | SharedStateName>;
