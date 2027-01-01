import type { RingerState } from './types';

const READY = 0;
const FLYING = 1;
const LANDED = 2;

/** Salta para cima de onde o jogador está e esmaga. A resposta é sair de baixo. */
export const LeapState: RingerState = {
  name: 'leap',
  enter(ringer) {
    ringer.step = READY;
    ringer.facePlayer();
    const { leap, leapFlight } = ringer.config;
    ringer.beginAttack({ ...leap, active: leapFlight.time * 2 });
  },
  update(ringer, dt) {
    const { leap, leapFlight, gravity } = ringer.config;
    const { motor } = ringer;
    const released = ringer.advanceAttack(dt);
    if (ringer.step === READY) {
      motor.walk(0, dt);
      if (!released) return null;
      ringer.facePlayer();
      const speed = ringer.playerDx / leapFlight.time;
      motor.launch(
        Math.max(-leapFlight.maxSpeed, Math.min(leapFlight.maxSpeed, speed)),
        (-gravity * leapFlight.time) / 2,
      );
      ringer.step = FLYING;
      return null;
    }
    if (ringer.step === FLYING) {
      // No primeiro passo o corpo ainda encosta no chão, mas a velocidade já é para cima.
      if (!motor.onFloor) return null;
      ringer.step = LANDED;
      motor.velocityX = 0;
      ringer.slam();
      ringer.beginAttack(leap, 'heavy', 0);
      if (ringer.isEnraged) ringer.parts.projectiles.quake(ringer, ringer.x, ringer.y);
    }
    if (ringer.attackPhase === 'active') ringer.strikeAround();
    return ringer.isAttackDone ? 'stalk' : null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
