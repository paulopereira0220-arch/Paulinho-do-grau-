import type { ImpState } from './types';

/** Murro de perto. Às vezes emenda um segundo. */
export const PunchState: ImpState = {
  name: 'punch',
  enter(imp) {
    imp.facePlayer();
    imp.beginAttack(imp.config.punch);
    // Guarda se ainda cabe um segundo murro nesta sequência.
    imp.planTime = imp.parts.random() < imp.config.secondPunchChance ? 1 : 0;
  },
  update(imp, dt) {
    const { config, motor } = imp;
    motor.walk(0, dt);
    if (imp.advanceAttack(dt)) motor.velocityX = imp.facing * config.punch.lunge;
    if (imp.attackPhase === 'active') {
      if (imp.strike()) return 'laugh';
      return null;
    }
    if (imp.attackPhase === 'recovery' && imp.planTime > 0) {
      imp.planTime = 0;
      imp.facePlayer();
      imp.beginAttack(config.punch, 'light', config.secondPunchWindup);
      return null;
    }
    return imp.isAttackDone ? 'prowl' : null;
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
