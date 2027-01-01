import type { FiendState } from './types';

/** Trancado na donzela de ferro. Nada fura o ferro; chegar perto ou bater acorda o que está dentro. */
export const DormantState: FiendState = {
  name: 'dormant',
  update(fiend, dt) {
    fiend.motor.walk(0, dt);
    const near = fiend.playerDistance < (fiend.config.dormant?.distance ?? 0);
    return near && Math.abs(fiend.parts.player.y - fiend.y) < 90 && fiend.isOnScreen ? 'waking' : null;
  },
};
