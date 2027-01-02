import type { BeelzebubMan } from '../BeelzebubMan';
import type { LordState } from './types';

/** Distância das costas do Paulinho em que ele reaparece. */
const BEHIND = 64;
const FADING = 0;
const GONE = 1;

/** Onde reaparecer: atrás dele, se couber; senão, na frente. */
function landing(lord: BeelzebubMan): number {
  const { player, solidAt } = lord.parts;
  const half = lord.plan.body.width / 2 + 6;
  const free = (x: number) =>
    solidAt(x, lord.y + 4) && !solidAt(x - half, lord.y - 8) && !solidAt(x + half, lord.y - 8);
  const beyond = Math.sign(player.x - lord.x) || 1;
  for (const side of [beyond, -beyond]) if (free(player.x + side * BEHIND)) return player.x + side * BEHIND;
  return lord.x;
}

/** Vira uma nuvem de moscas, atravessa a sala e volta a ser gente nas costas do Paulinho. A nuvem mostra para onde ele vai. */
export const VanishState: LordState<BeelzebubMan> = {
  name: 'vanish',
  enter(lord) {
    lord.step = FADING;
    lord.clock = 0;
    lord.facePlayer();
    lord.beginAttack({ ...lord.move.attack, active: 60 });
    lord.parts.bus.emit('enemy:buzz');
  },
  update(lord, dt) {
    const { motor, move } = lord;
    const released = lord.advanceAttack(dt);
    if (lord.step === FADING) {
      motor.walk(0, dt, 1600);
      if (!released) return null;
      lord.step = GONE;
      lord.isBuried = true;
      return null;
    }
    lord.clock += dt;
    const left = move.time - lord.clock;
    const gap = landing(lord) - lord.x;
    motor.velocityX = left > dt ? gap / left : 0;
    if (left > 0) return null;
    lord.ambush();
    return 'strike';
  },
  exit(lord) {
    lord.isBuried = false;
    lord.motor.velocityX = 0;
    lord.rested();
  },
};
