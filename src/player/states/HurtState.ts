import { settle } from './transitions';
import type { PlayerState } from './types';

/** Levou um golpe: é empurrado e perde o controle por um instante. */
export const HurtState: PlayerState = {
  name: 'hurt',
  enter({ combat }) {
    combat.resetCombo();
  },
  update(context) {
    return context.timeInState() >= context.combat.config.player.hurtTime ? settle(context) : null;
  },
};
