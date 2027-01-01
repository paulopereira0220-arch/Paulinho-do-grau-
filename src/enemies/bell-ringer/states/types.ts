import type { State } from '../../../core/state-machine/StateMachine';
import type { SharedStateName } from '../../shared/types';
import type { BellRinger } from '../BellRinger';

export type RingerMove = 'hammer' | 'quake' | 'charge';
export type RingerStateName = 'stalk' | RingerMove;
export type RingerState = State<BellRinger, RingerStateName | SharedStateName>;
