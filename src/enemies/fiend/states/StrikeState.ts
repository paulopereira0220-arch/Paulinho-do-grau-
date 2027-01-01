import type { FiendState } from './types';

/** Pancada, mordida ou rabada. Pode ter vários golpes seguidos e acertar os dois lados. */
export const StrikeState: FiendState = {
  name: 'strike',
  enter(fiend) {
    fiend.step = 1;
    fiend.facePlayer();
    fiend.beginAttack(fiend.move.attack, 'heavy');
  },
  update(fiend, dt) {
    const { attack, combo, around, slams } = fiend.move;
    fiend.motor.walk(0, dt);
    if (fiend.advanceAttack(dt)) {
      fiend.motor.velocityX = fiend.canWalk(fiend.facing) ? fiend.facing * attack.lunge : 0;
      if (slams) fiend.slam();
      fiend.release();
    }
    if (fiend.attackPhase === 'active') {
      if (around) fiend.strikeAround();
      else fiend.strike();
    }
    if (combo && fiend.attackPhase === 'recovery' && fiend.step < combo.hits) {
      fiend.step++;
      fiend.facePlayer();
      fiend.beginAttack(attack, 'heavy', combo.windup);
      return null;
    }
    return fiend.isAttackDone ? 'stalk' : null;
  },
  exit(fiend) {
    fiend.rested();
  },
};
