import type { FiendState } from './types';

const CROWD_DISTANCE = 44;

/** Vai para cima do Paulinho até o alcance do golpe. Colado em outro monstro, abre espaço. */
export const StalkState: FiendState = {
  name: 'stalk',
  update(fiend, dt) {
    const { config, motor, parts } = fiend;
    fiend.facePlayer();
    const crowd = fiend.playerDistance > config.keep * 0.6 ? parts.pack.crowding(fiend, CROWD_DISTANCE) : 0;
    const side = crowd || (fiend.playerDistance > config.keep ? fiend.facing : 0);
    motor.walk(side && fiend.canWalk(side) ? side * config.walkSpeed : 0, dt);
    return fiend.chooseMove();
  },
};
