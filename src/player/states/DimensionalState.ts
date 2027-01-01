import { settle, tryDash } from './transitions';
import type { PlayerState } from './types';

/** Corte Dimensional: forte e sempre crítico, mas lento. Errar custa caro. */
export const DimensionalState: PlayerState = {
  name: 'dimensional',
  enter({ input, motor, combat, bus, position }) {
    if (input.moveX !== 0) motor.face(input.moveX);
    combat.beginDimensional();
    const { windup, range } = combat.config.dimensional.attack;
    bus.emit('dimensional:charge', { ...position(), facing: motor.facing, range, seconds: windup });
  },
  update(context, dt) {
    const { motor, combat } = context;
    motor.run(0, dt);
    combat.advance(dt);
    if (combat.phase !== 'recovery') {
      // No ar ele flutua: não sobe nem cai durante o golpe.
      motor.hover();
      return null;
    }
    if (combat.recoveryProgress >= combat.config.dimensional.dashCancelFrom) {
      const dash = tryDash(context);
      if (dash) return dash;
    }
    return combat.isDone ? settle(context) : null;
  },
  exit({ combat, bus }) {
    const { cost, interruptRefund } = combat.config.dimensional;
    // Só dá para sair na preparação levando dano: devolve parte do fervor.
    if (combat.phase === 'windup') combat.vitals.gainFervor(cost * interruptRefund);
    combat.end();
    bus.emit('dimensional:end');
  },
};
