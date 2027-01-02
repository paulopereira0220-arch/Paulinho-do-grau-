import { settle, tryAttack, tryDash, tryJump, tryParry } from './transitions';
import type { PlayerState } from './types';

/** Puxa a corda e solta a flecha, no chão ou no ar. */
export const ShootState: PlayerState = {
  name: 'shoot',
  enter({ input, motor, combat }) {
    if (input.moveX !== 0) motor.face(input.moveX);
    combat.beginShot();
  },
  update(context, dt) {
    const { input, motor, combat, bus } = context;
    // No ar ele continua o pulo; no chão, para e firma o pé.
    if (motor.onFloor) {
      if (motor.isHardLanding) bus.emit('player:landed');
      motor.run(0, dt);
    } else motor.steer(input.moveX, dt);
    combat.advance(dt);
    const escape = tryDash(context);
    if (escape) return escape;
    if (combat.phase !== 'recovery') return null;
    return tryJump(context) ?? tryParry(context) ?? tryAttack(context) ?? (combat.isDone ? settle(context) : null);
  },
  exit({ combat }) {
    combat.end();
  },
};
