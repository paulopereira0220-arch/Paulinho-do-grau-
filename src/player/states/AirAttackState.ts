import { settle, tryDash, tryJump } from './transitions';
import type { PlayerState } from './types';

/** Rasgo de cima para baixo. O jogador continua se movendo no ar. */
export const AirAttackState: PlayerState = {
  name: 'airAttack',
  enter({ combat }) {
    combat.beginAir();
  },
  update(context, dt) {
    const { input, motor, combat, bus } = context;
    motor.steer(input.moveX, dt);
    combat.advance(dt);
    if (motor.onFloor) {
      if (motor.isHardLanding) bus.emit('player:landed');
      return settle(context);
    }
    if (combat.phase !== 'recovery') return null;
    return tryDash(context) ?? tryJump(context, combat.config.claws.comboBuffer) ?? (combat.isDone ? 'fall' : null);
  },
  exit({ combat }) {
    combat.end();
  },
};
