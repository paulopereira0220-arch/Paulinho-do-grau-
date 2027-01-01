import type { PlayerState } from './types';

/** Fim da linha. Quem decide o que acontece depois é a sala. */
export const DeadState: PlayerState = {
  name: 'dead',
  enter({ bus }) {
    bus.emit('player:died');
  },
  update({ motor }, dt) {
    motor.run(0, dt);
    return null;
  },
};
