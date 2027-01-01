import { settle } from './transitions';
import type { PlayerState } from './types';

/** Janela curta de defesa. Se nada acertar nela, ele fica aberto por um instante. */
export const ParryState: PlayerState = {
  name: 'parry',
  enter({ input, motor, combat }) {
    if (input.moveX !== 0) motor.face(input.moveX);
    combat.beginParry();
  },
  update(context, dt) {
    const { motor, combat } = context;
    motor.run(0, dt);
    combat.advance(dt);
    return combat.isDone ? settle(context) : null;
  },
  exit({ combat }) {
    combat.end();
  },
};
