import type { PlayerState } from './types';

export const JumpState: PlayerState = {
  name: 'jump',
  enter({ motor, bus }) {
    motor.jump();
    bus.emit('player:jumped');
  },
  update({ input, motor }) {
    motor.run(input.moveX);
    return motor.velocityY >= 0 ? 'fall' : null;
  },
};
