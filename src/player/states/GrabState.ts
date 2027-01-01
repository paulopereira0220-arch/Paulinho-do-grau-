import { grabGap } from '../../core/combat/grabScript';
import { settle } from './transitions';
import type { PlayerState } from './types';

/** Agarrão: corta as pernas do inimigo e bate a cara dele no chão. No vazio, só estica a mão. */
export const GrabState: PlayerState = {
  name: 'grab',
  enter({ motor, combat }) {
    combat.beginGrab();
    motor.slide(0);
  },
  update(context, dt) {
    const { motor, combat, position } = context;
    const { distance, walkSpeed, cutAt } = combat.config.grab;
    const grab = combat.grab;
    let speed = 0;
    if (grab?.captive && grab.time < cutAt) {
      // Se o inimigo não teve espaço para recuar, quem dá o passo é o Paulinho.
      const { captive } = grab;
      const gap = captive.x - motor.facing * (distance + grabGap(captive.grabShape)) - position().x;
      const ahead = position().x + Math.sign(gap) * 14;
      if (Math.abs(gap) > 1 && captive.canStand(ahead))
        speed = Math.sign(gap) * Math.min(walkSpeed, Math.abs(gap) / dt);
    }
    motor.slide(speed);
    return combat.advanceGrab(dt) ? settle(context) : null;
  },
  exit({ combat }) {
    combat.endGrab();
  },
};
