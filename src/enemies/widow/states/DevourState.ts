import type { State } from '../../../core/state-machine/StateMachine';
import type { FiendStateName } from '../../fiend/states/types';
import type { SharedStateName } from '../../shared/types';
import type { Widow } from '../Widow';

/** O Paulinho caiu: ela se arrasta até ele. O que acontece depois é cena (effects/Melting.ts). */
export const DevourState: State<Widow, FiendStateName | SharedStateName> = {
  name: 'devour',
  enter(widow) {
    widow.holdTime = null;
  },
  update(widow, dt) {
    const { speed, reach, maxTime } = widow.plan.devour;
    const { motor } = widow;
    if (widow.holdTime !== null) {
      motor.walk(0, dt, 2400);
      widow.holdTime += dt;
      return null;
    }
    widow.facePlayer();
    // Perto demais ela recua, para ele caber embaixo da boca.
    const gap = widow.playerDistance - reach;
    const near = Math.abs(gap) < 8;
    motor.walk(near ? 0 : Math.sign(gap) * widow.facing * speed, dt, 2400);
    if ((near && !widow.isAirborne) || widow.timeInState() >= maxTime) widow.holdTime = 0;
    return null;
  },
};
