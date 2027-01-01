import type { ImpState } from './types';

/** Gira a arma avançando sem parar. Não vira no caminho: a resposta é aparar ou atravessar com o dash. */
export const SpinState: ImpState = {
  name: 'spin',
  enter(imp) {
    imp.facePlayer();
    imp.beginAttack(imp.config.spin);
  },
  update(imp, dt) {
    const { config, motor } = imp;
    if (imp.attackPhase === 'windup') imp.facePlayer();
    imp.advanceAttack(dt);
    const spinning = imp.attackPhase === 'active';
    motor.walk(spinning && imp.canWalk(imp.facing) ? imp.facing * config.spinMove.speed : 0, dt, 900);
    if (spinning) imp.strikeAround();
    return imp.isAttackDone ? 'prowl' : null;
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
