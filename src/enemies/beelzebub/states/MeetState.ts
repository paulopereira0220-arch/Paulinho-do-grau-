import type { BeelzebubMan } from '../BeelzebubMan';
import type { LordState } from './types';

/** Até se levantar, ninguém fala. */
export const RISE_TIME = 0.65;

/** Estava de joelhos diante da fonte. Levanta, fala, e só depois a luta começa. */
export const MeetState: LordState<BeelzebubMan> = {
  name: 'waking',
  enter(lord) {
    lord.facePlayer();
    lord.step = 0;
    lord.parts.bus.emit('film:prepare', { film: 'metamorphosis' });
    lord.parts.bus.emit('boss:focus', { seconds: lord.plan.dormant!.time });
  },
  update(lord, dt) {
    lord.motor.walk(0, dt);
    if (lord.step === 0 && lord.timeInState() >= RISE_TIME) {
      lord.step = 1;
      lord.parts.bus.emit('boss:speak', { boss: 'beelzebub', scene: 'meet' });
    }
    return lord.timeInState() >= lord.plan.dormant!.time ? 'stalk' : null;
  },
  exit(lord) {
    lord.parts.bus.emit('enemy:roar', { x: lord.x, y: lord.y });
  },
};
