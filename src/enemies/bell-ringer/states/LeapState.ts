import type { BellRinger } from '../BellRinger';
import type { RingerState } from './types';

const READY = 0;
const FLYING = 1;
export const LANDED = 2;

/** Salta de braços erguidos e crava os dois punhos no chão. `aim` diz a que velocidade ele vai para o lado. */
const jump = (
  name: 'leap' | 'quake',
  aim: (ringer: BellRinger) => number,
  land: (ringer: BellRinger) => void,
): RingerState => ({
  name,
  enter(ringer) {
    ringer.step = READY;
    ringer.facePlayer();
    const { attack, flight } = plan(ringer, name);
    ringer.beginAttack({ ...attack, active: flight * 2 });
  },
  update(ringer, dt) {
    const { attack, flight } = plan(ringer, name);
    const { motor, config } = ringer;
    const released = ringer.advanceAttack(dt);
    if (ringer.step === READY) {
      motor.walk(0, dt);
      if (!released) return null;
      ringer.facePlayer();
      motor.launch(aim(ringer), (-config.gravity * flight) / 2);
      ringer.step = FLYING;
      return null;
    }
    if (ringer.step === FLYING) {
      // No primeiro passo o corpo ainda encosta no chão, mas a velocidade já é para cima.
      if (!motor.onFloor) return null;
      ringer.step = LANDED;
      motor.velocityX = 0;
      ringer.slam();
      ringer.beginAttack(attack, 'heavy', 0);
      land(ringer);
    }
    if (ringer.attackPhase === 'active') ringer.strikeAround();
    return ringer.isAttackDone ? 'stalk' : null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
});

const plan = ({ config }: BellRinger, name: 'leap' | 'quake') =>
  name === 'leap'
    ? { attack: config.leap, flight: config.leapFlight.time }
    : { attack: config.quake, flight: config.quakeFlight };

/** Para cima de onde o jogador está. A resposta é sair de baixo. */
export const LeapState = jump(
  'leap',
  (ringer) => {
    const { time, maxSpeed } = ringer.config.leapFlight;
    return Math.max(-maxSpeed, Math.min(maxSpeed, ringer.playerDx / time));
  },
  (ringer) => {
    if (ringer.isEnraged) ringer.parts.projectiles.quake(ringer, ringer.x, ringer.y);
  },
);

/** No mesmo lugar, e o chão solta uma onda para cada lado. A resposta é pular. */
export const QuakeState = jump(
  'quake',
  () => 0,
  (ringer) => ringer.parts.projectiles.quake(ringer, ringer.x, ringer.y),
);
