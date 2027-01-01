import type { RingerState } from './types';

/** O Paulinho caiu: corre até ele e o segura. O que acontece depois é cena (effects/Devouring.ts). */
export const DevourState: RingerState = {
  name: 'devour',
  enter(ringer) {
    ringer.holdTime = null;
  },
  update(ringer, dt) {
    const { speed, reach, maxTime } = ringer.config.devour;
    const { motor } = ringer;
    if (ringer.holdTime !== null) {
      motor.walk(0, dt, 2400);
      ringer.holdTime += dt;
      return null;
    }
    ringer.facePlayer();
    // Perto demais ele recua um passo, para o corpo caber na frente das garras.
    const gap = ringer.playerDistance - reach;
    motor.walk(Math.abs(gap) < 8 ? 0 : Math.sign(gap) * ringer.facing * speed, dt, 2400);
    const ready = Math.abs(gap) < 8 && !ringer.isAirborne;
    if (ready || ringer.timeInState() >= maxTime) ringer.holdTime = 0;
    return null;
  },
};
