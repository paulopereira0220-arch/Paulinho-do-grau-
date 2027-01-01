import type { ShieldState } from './types';

/** Avança devagar atrás do escudo. */
export const GuardState: ShieldState = {
  name: 'guard',
  enter(bearer) {
    bearer.chooseMove();
  },
  update(bearer, dt) {
    const { config, motor } = bearer;
    if (bearer.isPlayerBehind) return 'turn';
    const distance = bearer.playerDistance;
    const near = distance < config.attackDistance && Math.abs(bearer.parts.player.y - bearer.y) < 40;
    if (near && bearer.rest <= 0 && bearer.isOnScreen) return 'thrust';
    if (bearer.canBash) return 'bash';
    let direction: -1 | 0 | 1 = 0;
    if (distance < config.sightDistance && distance > config.attackDistance * 0.8) direction = bearer.facing;
    // Perto demais, recua um passo para a lança caber entre os dois.
    else if (distance < config.attackDistance * 0.6) direction = bearer.facing === 1 ? -1 : 1;
    motor.walk(direction && bearer.canWalk(direction) ? direction * config.walkSpeed : 0, dt);
    return null;
  },
};
