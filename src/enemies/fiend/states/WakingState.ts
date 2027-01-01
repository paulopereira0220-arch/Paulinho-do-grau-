import type { FiendState } from './types';

/** O ferro treme, as correntes estouram e o monstro sai. */
export const WakingState: FiendState = {
  name: 'waking',
  enter(fiend) {
    fiend.facePlayer();
  },
  update(fiend, dt) {
    fiend.motor.walk(0, dt);
    return fiend.timeInState() >= (fiend.config.dormant?.time ?? 0) ? 'stalk' : null;
  },
  exit(fiend) {
    const { x, y, parts } = fiend;
    fiend.shell = { x, y };
    fiend.slam(0);
    for (const direction of [-1, 1] as const)
      parts.bus.emit('gore:spray', { x, y: y - 50, direction, count: 16, power: 1.2 });
  },
};
