import type { RingerState } from './types';

/** Socos em sequência, avançando: um de braços abertos, outro reto. Duas; com fúria, três. Qualquer uma pode ser aparada. */
export const RakeState: RingerState = {
  name: 'rake',
  enter(ringer) {
    ringer.step = 1;
    ringer.facePlayer();
    ringer.beginAttack(ringer.config.rake, 'heavy');
  },
  update(ringer, dt) {
    const { rake, rakeNext } = ringer.config;
    ringer.motor.walk(0, dt);
    if (ringer.advanceAttack(dt)) ringer.motor.velocityX = ringer.facing * rake.lunge;
    if (ringer.attackPhase === 'active') ringer.strike();
    const hits = ringer.isEnraged ? rakeNext.rageHits : rakeNext.hits;
    if (ringer.attackPhase === 'recovery' && ringer.step < hits) {
      ringer.step++;
      ringer.facePlayer();
      ringer.beginAttack(rake, 'heavy', rakeNext.windup);
      return null;
    }
    return ringer.isAttackDone ? 'stalk' : null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
