import type { PlayerState } from './types';

export const FallState: PlayerState = {
  name: 'fall',
  update({ input, motor, bus }) {
    motor.run(input.moveX);
    if (!motor.onFloor) return null;
    // Degraus minúsculos não fazem barulho nem amassam o personagem.
    if (motor.isHardLanding) bus.emit('player:landed');
    return input.moveX !== 0 ? 'run' : 'idle';
  },
};
