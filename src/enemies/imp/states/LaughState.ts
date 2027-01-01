import type { ImpState } from './types';

/** Acertou! Ri na cara do jogador, e fica aberto enquanto isso. */
export const LaughState: ImpState = {
  name: 'laugh',
  enter(imp) {
    imp.parts.bus.emit('enemy:laugh');
  },
  update(imp, dt) {
    if (imp.isFlying) imp.motor.fly(-imp.facing * 50, -60, dt);
    else imp.motor.walk(0, dt);
    if (imp.timeInState() < imp.config.laughTime) return null;
    return imp.isFlying ? 'hover' : 'prowl';
  },
};
