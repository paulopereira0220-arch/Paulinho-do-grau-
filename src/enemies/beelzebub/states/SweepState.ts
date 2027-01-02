import type { BeelzebubFly } from '../BeelzebubFly';
import type { LordState } from './types';

const BACKING = 0;
const CROSSING = 1;
/** Recua até esta distância do Paulinho, ou até a parede. */
const RUN_UP = 250;
const BACK_SPEED = 300;
/** Depois de passar por ele, ainda voa isto. */
const BEYOND = 190;
const MAX_TIME = 2.2;
/** Espera entre uma passada e a outra. */
const AGAIN = 0.34;

const isOpen = ({ x, y, plan, parts }: BeelzebubFly, side: number): boolean =>
  !parts.solidAt(x + side * (plan.body.width / 2 + 8), y - 40);

/** Recua, desce até a altura dele e atravessa a arena de uma vez. A resposta é o dash através dela, ou aparar. */
export const SweepState: LordState<BeelzebubFly> = {
  name: 'sweep',
  enter(lord) {
    lord.motor.flying = true;
    lord.step = BACKING;
    lord.clock = 0;
    lord.passes = 0;
    lord.facePlayer();
    lord.beginAttack({ ...lord.move.attack, active: 60 }, 'heavy');
    lord.parts.bus.emit('enemy:buzz');
  },
  update(lord, dt) {
    const { motor, parts, move } = lord;
    const level = (lord.floorUnder(parts.player.x, parts.player.y - 4) - 3 - lord.y) * 6;
    const released = lord.advanceAttack(dt);
    if (lord.step === BACKING) {
      lord.facePlayer();
      const back = -lord.facing;
      const far = lord.playerDistance > RUN_UP || !isOpen(lord, back);
      motor.fly(far ? 0 : back * BACK_SPEED, level, dt, 1500);
      if (!released) return null;
      lord.step = CROSSING;
      lord.clock = 0;
      parts.bus.emit('enemy:roar', { x: lord.x, y: lord.y });
      return null;
    }
    lord.clock += dt;
    motor.fly(lord.facing * move.speed, level * 0.3, dt, 3600);
    lord.strike();
    const past = -lord.playerDx * lord.facing > BEYOND;
    if (!past && lord.clock < MAX_TIME && isOpen(lord, lord.facing)) return null;
    lord.passes++;
    motor.velocityX *= 0.35;
    if (lord.passes >= lord.act.passes + (lord.isEnraged ? 1 : 0)) return 'stalk';
    lord.step = BACKING;
    lord.facePlayer();
    lord.beginAttack({ ...move.attack, active: 60 }, 'heavy', AGAIN);
    return null;
  },
  exit(lord) {
    lord.rested();
  },
};
