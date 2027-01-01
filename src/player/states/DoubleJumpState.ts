import { rise } from './JumpState';
import type { PlayerState } from './types';

export const DoubleJumpState: PlayerState = {
  name: 'doubleJump',
  enter({ motor, bus }) {
    motor.airJump();
    bus.emit('player:jumped', { double: true });
  },
  update: rise,
};
