import type { RingerState } from './types';

/** Bate o sino no chão e solta uma onda para cada lado. A resposta é pular. */
export const QuakeState: RingerState = {
  name: 'quake',
  enter(ringer) {
    ringer.facePlayer();
    const { windup, recovery } = ringer.config.quake;
    ringer.beginAttack({ ...ringer.config.hammer, windup, active: 0.1, recovery }, 'heavy');
  },
  update(ringer, dt) {
    ringer.motor.walk(0, dt);
    if (ringer.advanceAttack(dt)) {
      ringer.slam();
      ringer.parts.projectiles.quake(ringer, ringer.x + ringer.facing * 30, ringer.y);
    }
    return ringer.isAttackDone ? 'stalk' : null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
