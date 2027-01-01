import type { FiendState } from './types';

const READY = 0;
const FLYING = 1;
export const LANDED = 2;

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
      // Quem só bate na descida cai com as garras no alvo; os outros, com o corpo.
      const short = fiend.move.strikesAt > 0 ? attack.range : 0;
      const reach = Math.max(0, fiend.playerDistance - short) / time;
      motor.launch(fiend.facing * Math.min(speed, reach), (-config.gravity * time) / 2);
      fiend.step = FLYING;
      fiend.clock = 0;
      return null;
    }
    if (fiend.step === FLYING) {
      fiend.clock += dt;
      if (fiend.clock >= fiend.move.strikesAt * time) fiend.strike();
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
