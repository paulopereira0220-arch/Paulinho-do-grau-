import type { FiendState } from './types';

const READY = 0;
const FLYING = 1;
const LANDED = 2;

/** Salta em cima do Paulinho de boca aberta. A resposta é passar por baixo ou aparar. */
export const PounceState: FiendState = {
  name: 'pounce',
  enter(fiend) {
    fiend.step = READY;
    fiend.facePlayer();
    fiend.beginAttack({ ...fiend.move.attack, active: fiend.move.time * 2 }, 'heavy');
  },
  update(fiend, dt) {
    const { attack, time, speed } = fiend.move;
    const { motor, config } = fiend;
    const released = fiend.advanceAttack(dt);
    if (fiend.step === READY) {
      motor.walk(0, dt);
      if (!released) return null;
      fiend.facePlayer();
      motor.launch(Math.max(-speed, Math.min(speed, fiend.playerDx / time)), (-config.gravity * time) / 2);
      fiend.step = FLYING;
      return null;
    }
    if (fiend.step === FLYING) {
      fiend.strike();
      // No primeiro passo o corpo ainda encosta no chão, mas a velocidade já é para cima.
      if (!motor.onFloor) return null;
      fiend.step = LANDED;
      motor.velocityX *= 0.3;
      fiend.slam(0, true);
      fiend.release();
      fiend.beginAttack(attack, 'heavy', 0);
    }
    motor.walk(0, dt);
    return fiend.isAttackDone ? 'stalk' : null;
  },
  exit(fiend) {
    fiend.rested();
  },
};
