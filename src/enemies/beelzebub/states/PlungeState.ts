import type { BeelzebubFly } from '../BeelzebubFly';
import type { LordState } from './types';

const RISING = 0;
const FALLING = 1;
export const STUCK = 2;
/** Altura em que ela espera em cima do Paulinho, e a velocidade com que o acompanha. */
const ABOVE = 112;
const TRACK = 330;
/** Nesta parte final do aviso ela para de acompanhar: é a hora de sair de baixo. */
const LOCKED = 0.78;
const MAX_FALL = 1;

/** Sobe, fica em cima dele e despenca. Presa no chão por um instante, é a melhor hora de bater. */
export const PlungeState: LordState<BeelzebubFly> = {
  name: 'plunge',
  enter(lord) {
    lord.motor.flying = true;
    lord.step = RISING;
    lord.clock = 0;
    lord.beginAttack({ ...lord.move.attack, active: 60 }, 'heavy');
    lord.parts.bus.emit('enemy:buzz');
  },
  update(lord, dt) {
    const { motor, parts, move } = lord;
    const released = lord.advanceAttack(dt);
    if (lord.step === RISING) {
      const floor = lord.floorUnder(parts.player.x, parts.player.y - 4);
      const locked = lord.attackProgress > LOCKED;
      const side = locked ? 0 : Math.max(-TRACK, Math.min(TRACK, lord.playerDx * 7));
      if (!locked) lord.facePlayer();
      motor.fly(side, Math.max(-260, Math.min(260, (floor - ABOVE - lord.y) * 6)), dt, 1900);
      if (!released) return null;
      lord.step = FALLING;
      motor.launch(0, move.speed);
      return null;
    }
    if (lord.step === FALLING) {
      lord.clock += dt;
      motor.launch(0, move.speed);
      lord.strikeAround();
      if (!motor.onFloor && lord.clock < MAX_FALL) return null;
      lord.step = STUCK;
      motor.launch(0, 0);
      lord.slam(0);
      lord.release();
      lord.beginAttack(move.attack, 'heavy', 0);
      return null;
    }
    motor.fly(0, 0, dt);
    if (lord.attackPhase === 'active') lord.strikeAround();
    return lord.isAttackDone ? 'stalk' : null;
  },
  exit(lord) {
    lord.rested();
  },
};
