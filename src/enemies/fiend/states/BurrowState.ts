import type { FiendState } from './types';

const DIVE = 0;
const DIG = 1;
const RUMBLE = 2;
const RISE = 3;
/** Tempo parado embaixo dos pés do Paulinho, tremendo o chão: é o aviso. */
export const RUMBLE_TIME = 0.5;

/** Mergulha na terra, persegue por baixo e sai de boca aberta. A resposta é correr quando o chão tremer. */
export const BurrowState: FiendState = {
  name: 'burrow',
  enter(fiend) {
    fiend.step = DIVE;
    fiend.clock = 0;
    fiend.facePlayer();
    fiend.beginAttack({ ...fiend.move.attack, active: 60 });
  },
  update(fiend, dt) {
    const { attack, speed, time } = fiend.move;
    const { motor } = fiend;
    fiend.clock += dt;
    const released = fiend.advanceAttack(dt);
    if (fiend.step === DIVE) {
      motor.walk(0, dt);
      if (!released) return null;
      fiend.isBuried = true;
      fiend.slam(0, true);
      [fiend.step, fiend.clock] = [DIG, 0];
      return null;
    }
    if (fiend.step === DIG) {
      const side = fiend.playerDx < 0 ? -1 : 1;
      const close = fiend.playerDistance < 10;
      motor.walk(!close && fiend.canWalk(side) ? side * speed : 0, dt, 1600);
      if (fiend.clock >= time || (close && fiend.clock > 0.35)) [fiend.step, fiend.clock] = [RUMBLE, 0];
      return null;
    }
    motor.walk(0, dt, 2400);
    if (fiend.step === RUMBLE) {
      if (fiend.clock < RUMBLE_TIME) return null;
      fiend.step = RISE;
      fiend.isBuried = false;
      fiend.facePlayer();
      fiend.slam(0);
      fiend.release();
      fiend.beginAttack(attack, 'heavy', 0);
    }
    if (fiend.attackPhase === 'active') fiend.strikeAround();
    return fiend.isAttackDone ? 'stalk' : null;
  },
  exit(fiend) {
    fiend.isBuried = false;
    fiend.rested();
  },
};
