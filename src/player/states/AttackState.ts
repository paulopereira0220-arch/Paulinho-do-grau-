import { settle, tryDash, tryDimensional, tryJump, tryParry } from './transitions';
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
    // Dash e pulo cancelam a recuperação, nunca a preparação. O pulo apertado no meio do golpe
    // fica guardado pelo mesmo tempo que o próximo golpe, para o botão nunca parecer ignorado.
    const { comboBuffer } = combat.config.sword;
    const escape = tryDash(context) ?? tryJump(context, comboBuffer) ?? tryParry(context) ?? tryDimensional(context);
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
