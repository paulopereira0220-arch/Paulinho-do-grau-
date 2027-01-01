import type { RingerState } from './types';

/** Perdeu metade da vida: ruge e fica furioso. */
export const RoarState: RingerState = {
  name: 'roar',
  enter(ringer) {
    ringer.facePlayer();
    ringer.isEnraged = true;
    ringer.parts.bus.emit('enemy:roar', { x: ringer.x, y: ringer.y });
  },
  update(ringer, dt) {
    ringer.motor.walk(0, dt);
    return ringer.timeInState() >= ringer.config.rage.roarTime ? 'stalk' : null;
  },
};
