import type { Beelzebub } from '../Beelzebub';
import type { LordState } from './types';

/** Perdeu metade da vida: grita, e daí em diante luta mais rápido e repete mais os golpes. */
export const FuryState: LordState<Beelzebub> = {
  name: 'roar',
  enter(lord) {
    lord.facePlayer();
    lord.isEnraged = true;
    lord.parts.bus.emit('enemy:roar', { x: lord.x, y: lord.y });
  },
  update(lord, dt) {
    lord.brake(dt);
    return lord.timeInState() >= lord.plan.rage.roarTime ? 'stalk' : null;
  },
};
