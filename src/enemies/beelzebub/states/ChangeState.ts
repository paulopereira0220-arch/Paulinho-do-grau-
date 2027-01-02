import type { BeelzebubMan } from '../BeelzebubMan';
import type { LordState } from './types';

/** A barra volta a encher nesta parte da transformação. */
const REFILL_FROM = 0.45;

/** Sangra, fala, passa o filme do dono, e a mosca rompe a pele dele. Nada o fere até o fim; quem sai daqui é a segunda forma. */
export const ChangeState: LordState<BeelzebubMan> = {
  name: 'change',
  enter(lord) {
    lord.rested();
    lord.isBuried = false;
    lord.step = 0;
    lord.facePlayer();
    lord.motor.velocityX = 0;
    const { startAt, time } = lord.change;
    lord.parts.projectiles.clear();
    lord.parts.bus.emit('boss:focus', { seconds: startAt + time });
    lord.parts.bus.emit('enemy:roar', { x: lord.x, y: lord.y });
  },
  update(lord, dt) {
    const { speakAt, filmAt, startAt, time, burstAt, push } = lord.change;
    const { bus, player } = lord.parts;
    const now = lord.timeInState();
    lord.motor.walk(0, dt);
    if (lord.step === 0 && now >= speakAt) {
      lord.step = 1;
      bus.emit('boss:speak', { boss: 'beelzebub', scene: 'change' });
    }
    // A conversa e o filme param o jogo: cada um só começa quando o anterior acaba.
    if (lord.step === 1 && now >= filmAt) {
      lord.step = 2;
      bus.emit('film:play', { film: 'metamorphosis' });
    }
    if (lord.step === 2 && now >= startAt + burstAt) {
      lord.step = 3;
      bus.emit('enemy:roar', { x: lord.x, y: lord.y });
      bus.emit('enemy:slam', { x: lord.x, y: lord.y, small: false });
      player.yank?.((Math.sign(player.x - lord.x) || -1) * push);
    }
    const refill = (lord.changed - REFILL_FROM) / (1 - REFILL_FROM);
    if (refill > 0) lord.health.raiseTo(lord.health.max * refill);
    if (now >= startAt + time) {
      lord.health.refill();
      lord.vanish();
    }
    return null;
  },
};
