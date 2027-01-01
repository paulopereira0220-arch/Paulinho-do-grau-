import type { PlayerState } from './types';

export const RunState: PlayerState = {
  name: 'run',
  update({ input, motor }) {
    motor.run(input.moveX);
    if (!motor.onFloor) return 'fall';
    if (input.justPressed('jump')) return 'jump';
    return input.moveX === 0 ? 'idle' : null;
  },
};
