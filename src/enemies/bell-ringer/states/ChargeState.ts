import type { RingerState } from './types';

/** Investida com o sino na frente. Se bater na parede, fica tonto. */
export const ChargeState: RingerState = {
  name: 'charge',
  enter(ringer) {
    ringer.facePlayer();
    ringer.beginAttack(ringer.config.charge, 'heavy');
  },
  update(ringer, dt) {
    const { config, motor, facing } = ringer;
    ringer.advanceAttack(dt);
    if (ringer.attackPhase !== 'active') {
      motor.walk(0, dt, 900);
      return ringer.isAttackDone ? 'stalk' : null;
    }
    motor.walk(facing * config.chargeSpeed, dt, 1400);
    ringer.strike();
    if (ringer.canWalk(facing)) return null;
    ringer.slam();
    ringer.stun(config.crashStun);
    return null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
