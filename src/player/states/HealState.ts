import { settle, tryDash } from './transitions';
import type { PlayerState } from './types';

/** Bebe um frasco, parado. O frasco só é gasto no fim: dash ou dano interrompem sem perder nada. */
export const HealState: PlayerState = {
  name: 'heal',
  update(context, dt) {
    const { motor, combat, bus } = context;
    motor.run(0, dt);
    if (!motor.onFloor) return settle(context);
    const escape = tryDash(context);
    if (escape) return escape;
    if (context.timeInState() < combat.config.healing.time) return null;
    combat.vitals.drink();
    bus.emit('player:healed', context.position());
    return settle(context);
  },
};
