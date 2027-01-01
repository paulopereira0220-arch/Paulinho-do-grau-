import type { State } from '../../../core/state-machine/StateMachine';
import type { SharedStateName } from '../../shared/types';
import type { ShieldBearer } from '../ShieldBearer';

export type ShieldMove = 'thrust' | 'double' | 'bash';
export type ShieldStateName = 'guard' | 'turn' | 'thrust' | 'bash';
export type ShieldState = State<ShieldBearer, ShieldStateName | SharedStateName>;
