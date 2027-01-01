import type { State } from '../../../core/state-machine/StateMachine';
import type { SharedStateName } from '../../shared/types';
import type { BellRinger } from '../BellRinger';

export type RingerMove = 'hammer' | 'quake' | 'charge' | 'rake' | 'leap' | 'geyser';
export type RingerStateName = 'stalk' | 'roar' | 'devour' | RingerMove;
export type RingerState = State<BellRinger, RingerStateName | SharedStateName>;
