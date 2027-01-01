import { settle, tryActions } from './transitions';
import type { PlayerState } from './types';

export const RunState: PlayerState = {
  name: 'run',
  update(context, dt) {
    context.motor.run(context.input.moveX, dt);
    const next = tryActions(context) ?? settle(context);
    return next === 'run' ? null : next;
  },
};
