import type { BeelzebubFly } from '../BeelzebubFly';
import type { LordState } from './types';

/** Golpe de longe, parada no ar. A explosão precisa do chão perto, para a onda correr por ele. */
export const HangingCastState: LordState<BeelzebubFly> = {
  name: 'cast',
  enter(lord) {
    lord.motor.flying = true;
    lord.facePlayer();
    lord.beginAttack(lord.move.attack, 'heavy');
  },
  update(lord, dt) {
    const { motor, plan, parts } = lord;
    const height = lord.act.around ? 4 : plan.flight!.height;
    const floor = lord.floorUnder(parts.player.x, parts.player.y - 4);
    motor.fly(0, Math.max(-120, Math.min(120, (floor - height - lord.y) * 4)), dt);
    if (lord.attackPhase === 'windup') lord.facePlayer();
    lord.advanceAttack(dt);
    return lord.isAttackDone ? 'stalk' : null;
  },
  exit(lord) {
    lord.rested();
  },
};
