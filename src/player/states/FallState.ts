import { settle, tryDash, tryJump } from './transitions';
import type { PlayerState } from './types';

export const FallState: PlayerState = {
  name: 'fall',
  update(context, dt) {
    const { input, motor, bus } = context;
    motor.run(input.moveX, dt);
    // Degraus minúsculos não fazem barulho nem amassam o personagem.
    if (motor.onFloor && motor.isHardLanding) bus.emit('player:landed');
    const next = tryDash(context) ?? tryJump(context) ?? settle(context);
    return next === 'fall' ? null : next;
  },
};
