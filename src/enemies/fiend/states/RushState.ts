import type { FiendState } from './types';

/** Corre para cima do Paulinho com a arma na frente. Se bater na parede, fica tonto. */
export const RushState: FiendState = {
  name: 'rush',
  enter(fiend) {
    fiend.facePlayer();
    fiend.beginAttack(fiend.move.attack, 'heavy');
  },
  update(fiend, dt) {
    const { motor, facing, move } = fiend;
    fiend.advanceAttack(dt);
    if (fiend.attackPhase !== 'active') {
      motor.walk(0, dt, 900);
      return fiend.isAttackDone ? 'stalk' : null;
    }
    motor.walk(facing * move.speed, dt, 1400);
    fiend.strike();
    if (fiend.canWalk(facing)) return null;
    // Na beirada ele só freia; na parede, bate a cabeça.
    if (!fiend.parts.solidAt(fiend.x + facing * (fiend.config.body.width / 2 + 5), fiend.y - 8)) return 'stalk';
    fiend.slam(fiend.config.body.width / 2, true);
    fiend.stun(move.time);
    return null;
  },
  exit(fiend) {
    fiend.rested();
  },
};
