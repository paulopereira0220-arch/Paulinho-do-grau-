import type { PlayerState } from './types';

export const IdleState: PlayerState = {
  name: 'idle',
  update({ input, motor }) {
    motor.run(input.moveX);
    if (!motor.onFloor) return 'fall';
    if (input.justPressed('jump')) return 'jump';
    return input.moveX !== 0 ? 'run' : null;
  },
};
