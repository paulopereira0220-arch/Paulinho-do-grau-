import { settle, tryDash, tryDimensional, tryGrab, tryJump, tryParry, tryShoot } from './transitions';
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
    // Dash, pulo e agarrão cancelam a recuperação, nunca a preparação. O pulo e o agarrão apertados no meio do
    // golpe ficam guardados pelo mesmo tempo que o próximo golpe, para o botão nunca parecer ignorado.
    const { comboBuffer } = combat.config.sword;
    const escape =
      tryDash(context) ??
      tryJump(context, comboBuffer) ??
      tryParry(context) ??
      tryGrab(context, comboBuffer) ??
      tryDimensional(context) ??
      tryShoot(context);
    if (escape) return escape;
    if (combat.canContinueCombo && motor.onFloor && input.wasPressedWithin('attack', comboBuffer)) {
      input.consume('attack');
      return 'attack';
    }
    return combat.isDone ? settle(context) : null;
  },
  exit({ combat }) {
    combat.end();
  },
};
