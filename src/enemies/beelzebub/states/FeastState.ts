import type { Beelzebub } from '../Beelzebub';
import type { LordState } from './types';

/** O Paulinho caiu: ele chega perto e solta as moscas. O que acontece depois é cena (effects/Feasting.ts). */
export const FeastState: LordState<Beelzebub> = {
  name: 'devour',
  enter(lord) {
    lord.holdTime = null;
    lord.isBuried = false;
  },
  update(lord, dt) {
    const { speed, reach, maxTime } = lord.plan.devour;
    const { motor } = lord;
    if (lord.holdTime !== null) {
      lord.brake(dt);
      lord.holdTime += dt;
      return null;
    }
    lord.facePlayer();
    const gap = lord.playerDistance - reach;
    const near = Math.abs(gap) < 10;
    const side = near ? 0 : Math.sign(gap) * lord.facing * speed;
    if (motor.flying) motor.fly(side, (lord.floorBelow() - 10 - lord.y) * 3, dt, 2400);
    else motor.walk(side, dt, 2400);
    if ((near && !lord.isAirborne) || lord.timeInState() >= maxTime) lord.holdTime = 0;
    return null;
  },
};
