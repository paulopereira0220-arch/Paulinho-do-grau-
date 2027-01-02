import type { FiendState } from './types';

const READY = 0;
const DIVING = 1;
/** O caminho é o do GIF do dono: recua subindo, desce em diagonal, rasga rente ao chão e sobe de novo. */
const BACK_OFF = { x: 105, y: -62, until: 0.6 };
/** Parte do mergulho em que ele desce; no resto passa reto, rasgando. */
const DESCENT = 0.6;
const GLIDE = 0.45;
const LIFT = { x: 50, y: -60 };
/** Distância entre os pés dele e o chão do Paulinho no fim da descida. */
const CLEARANCE = 4;

/** Mergulha no Paulinho com as garras das asas. A resposta é aparar, ou passar por baixo com o dash. */
export const SwoopState: FiendState = {
  name: 'swoop',
  enter(fiend) {
    fiend.step = READY;
    fiend.facePlayer();
    fiend.beginAttack({ ...fiend.move.attack, active: fiend.move.time }, 'heavy');
  },
  update(fiend, dt) {
    const { motor, config, parts } = fiend;
    const { attack, time, speed, strikesAt } = fiend.move;
    if (fiend.advanceAttack(dt)) {
      fiend.facePlayer();
      const fall = time * DESCENT;
      // Para a tempo de as garras, e não o corpo, chegarem nele.
      const reach = Math.max(0, fiend.playerDistance - config.body.width / 2 - attack.range * 0.5);
      const drop = Math.max(0, parts.player.y - CLEARANCE - fiend.y);
      motor.launch(fiend.facing * Math.min(speed, reach / fall), Math.min(speed, drop / fall));
      fiend.step = DIVING;
      fiend.clock = 0;
      return null;
    }
    if (fiend.step === READY) {
      fiend.facePlayer();
      const leaving = fiend.attackProgress < BACK_OFF.until;
      motor.fly(leaving ? -fiend.facing * BACK_OFF.x : 0, leaving ? BACK_OFF.y : 0, dt, 700);
      return null;
    }
    if (fiend.attackPhase === 'active') {
      fiend.clock += dt;
      if (fiend.clock >= strikesAt * time) fiend.strike();
      if (fiend.clock >= DESCENT * time) motor.fly(fiend.facing * speed * GLIDE, 0, dt, 2400);
      return null;
    }
    motor.fly(fiend.facing * LIFT.x, LIFT.y, dt, 900);
    return fiend.isAttackDone ? 'stalk' : null;
  },
  exit(fiend) {
    fiend.rested();
  },
};
