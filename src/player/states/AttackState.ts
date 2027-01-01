import { settle, tryDash, tryDimensional, tryParry } from './transitions';
import type { PlayerState } from './types';

/** Os três golpes de garra no chão. Apertar de novo durante o golpe emenda o próximo. */
export const AttackState: PlayerState = {
  name: 'attack',
  enter({ input, motor, combat }) {
    if (input.moveX !== 0) motor.face(input.moveX);
    combat.beginCombo();
  },
  update(context, dt) {
    const { input, motor, combat } = context;
    motor.run(0, dt);
    if (combat.advance(dt)) motor.lunge(combat.lungeSpeed);
    if (combat.phase !== 'recovery') return null;
    // O dash cancela a recuperação, nunca a preparação.
    const escape = tryDash(context) ?? tryParry(context) ?? tryDimensional(context);
    if (escape) return escape;
    if (combat.canContinueCombo && motor.onFloor && input.wasPressedWithin('attack', combat.config.claws.comboBuffer)) {
      input.consume('attack');
      return 'attack';
    }
    return combat.isDone ? settle(context) : null;
  },
  exit({ combat }) {
    combat.end();
  },
};
