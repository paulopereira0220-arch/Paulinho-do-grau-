import type { FiendState } from './types';

/** Golpe de longe: cospe, atira caveiras ou faz o ácido sair do chão. */
export const CastState: FiendState = {
  name: 'cast',
  enter(fiend) {
    fiend.facePlayer();
    fiend.beginAttack(fiend.move.attack);
  },
  update(fiend, dt) {
    fiend.motor.walk(0, dt);
    if (fiend.attackPhase === 'windup') fiend.facePlayer();
    if (fiend.advanceAttack(dt)) fiend.release();
    return fiend.isAttackDone ? 'stalk' : null;
  },
  exit(fiend) {
    fiend.rested();
  },
};
