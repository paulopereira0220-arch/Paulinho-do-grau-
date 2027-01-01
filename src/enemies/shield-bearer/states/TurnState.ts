import type { ShieldState } from './types';

/** Demora a virar: é a brecha de quem deu o dash para as costas dele. */
export const TurnState: ShieldState = {
  name: 'turn',
  update(bearer, dt) {
    bearer.motor.walk(0, dt);
    if (bearer.timeInState() < bearer.config.turnTime) return null;
    bearer.facePlayer();
    return 'guard';
  },
};
