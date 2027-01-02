import type { RingerState } from './types';

/** Soco reto, com o braço inteiro. Dá para aparar. */
export const HammerState: RingerState = {
  name: 'hammer',
  enter(ringer) {
    ringer.facePlayer();
    ringer.beginAttack(ringer.config.hammer, 'heavy');
  },
  update(ringer, dt) {
    ringer.motor.walk(0, dt);
    if (ringer.advanceAttack(dt)) {
      ringer.motor.velocityX = ringer.facing * ringer.config.hammer.lunge;
    }
    if (ringer.attackPhase === 'active') ringer.strike();
    return ringer.isAttackDone ? 'stalk' : null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
