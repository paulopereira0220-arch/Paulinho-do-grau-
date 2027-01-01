import type { ImpState } from './types';

/** Viu um companheiro morrer: dá um pulo para trás. */
export const ScaredState: ImpState = {
  name: 'scared',
  enter(imp) {
    imp.facePlayer();
    imp.dropPlan();
  },
  update(imp, dt) {
    const { config, motor } = imp;
    const away = imp.facing === 1 ? -1 : 1;
    if (imp.isFlying) motor.fly(away * config.flySpeed, -20, dt);
    else motor.walk(imp.canWalk(away) ? away * config.walkSpeed : 0, dt);
    if (imp.timeInState() < config.scareTime) return null;
    return imp.isFlying ? 'hover' : 'prowl';
  },
};
