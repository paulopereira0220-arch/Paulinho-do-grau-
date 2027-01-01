import { settle, tryDash, tryJump } from './transitions';
import type { PlayerState } from './types';

export const IdleState: PlayerState = {
  name: 'idle',
  update(context, dt) {
    context.motor.run(context.input.moveX, dt);
    const next = tryDash(context) ?? tryJump(context) ?? settle(context);
    return next === 'idle' ? null : next;
  },
};
