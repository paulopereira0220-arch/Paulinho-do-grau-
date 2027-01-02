import type { RingerState } from './types';

const RUN = 0;
export const PUNCH = 1;

/** Dispara em cima do Paulinho e, ao chegar, dá um soco reto. Quem passa por ele o faz bater na parede e ficar tonto. */
export const ChargeState: RingerState = {
  name: 'charge',
  enter(ringer) {
    const { charge, chargeRun } = ringer.config;
    ringer.step = RUN;
    ringer.facePlayer();
    ringer.beginAttack({ ...charge, windup: chargeRun.windup, active: chargeRun.time, recovery: 0 });
  },
  update(ringer, dt) {
    const { charge, chargeRun, crashStun, body } = ringer.config;
    const { motor, facing } = ringer;
    const released = ringer.advanceAttack(dt);
    if (ringer.step === PUNCH) {
      motor.walk(0, dt, 900);
      if (released) motor.velocityX = facing * charge.lunge;
      if (ringer.attackPhase === 'active') ringer.strike();
      return ringer.isAttackDone ? 'stalk' : null;
    }
    if (ringer.attackPhase === 'windup') {
      motor.walk(0, dt, 900);
      return null;
    }
    const ahead = ringer.playerDx * facing;
    if ((ahead > 0 && ahead < body.width / 2 + charge.range) || ringer.isAttackDone) {
      ringer.step = PUNCH;
      ringer.beginAttack(charge, 'heavy');
      return null;
    }
    motor.walk(facing * chargeRun.speed, dt, 1400);
    if (ringer.canWalk(facing)) return null;
    ringer.slam();
    ringer.stun(crashStun);
    return null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
