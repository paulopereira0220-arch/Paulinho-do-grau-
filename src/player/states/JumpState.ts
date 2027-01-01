import { tryDash, tryJump } from './transitions';
import type { PlayerContext, PlayerState, PlayerStateName } from './types';

/** Subida comum ao pulo e ao pulo duplo. */
export function rise(context: PlayerContext, dt: number): PlayerStateName | null {
  const { input, motor } = context;
  motor.run(input.moveX, dt);
  const next = tryDash(context) ?? tryJump(context);
  if (next) return next;
  if (motor.velocityY >= 0) return 'fall';
  // Depois do corte a subida continua como queda: assim o corte acontece uma vez só.
  return !input.isHeld('jump') && motor.cutJump() ? 'fall' : null;
}

export const JumpState: PlayerState = {
  name: 'jump',
  enter({ motor, bus }) {
    motor.jump();
    bus.emit('player:jumped', { double: false });
  },
  update: rise,
};
