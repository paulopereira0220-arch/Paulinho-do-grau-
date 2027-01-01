import type { RingerState } from './types';

/** Arrasta o sino na direção do jogador até escolher o próximo golpe. */
export const StalkState: RingerState = {
  name: 'stalk',
  update(ringer, dt) {
    const { config, motor } = ringer;
    ringer.facePlayer();
    const walks = ringer.playerDistance > config.nearDistance * 0.7 && ringer.canWalk(ringer.facing);
    motor.walk(walks ? ringer.facing * config.walkSpeed * (ringer.isEnraged ? config.rage.walkScale : 1) : 0, dt);
    return ringer.rest <= 0 && ringer.isOnScreen ? ringer.chooseMove() : null;
  },
};
