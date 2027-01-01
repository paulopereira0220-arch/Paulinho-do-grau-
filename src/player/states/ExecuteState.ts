import { settle } from './transitions';
import type { PlayerState } from './types';

/** Golpe especial contra quem está com a postura quebrada. Ninguém acerta o jogador durante ele. */
export const ExecuteState: PlayerState = {
  name: 'execute',
  enter({ motor, combat, position }) {
    const target = combat.findExecutable();
    if (target) motor.face(target.x < position().x ? -1 : 1);
    combat.beginExecution();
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
