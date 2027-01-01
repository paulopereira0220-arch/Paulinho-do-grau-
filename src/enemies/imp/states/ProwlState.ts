import type { ImpState } from './types';

/** No chão: ronda o jogador e, quando chega a sua vez, avança para bater, salta ou cospe fogo. */
export const ProwlState: ImpState = {
  name: 'prowl',
  enter(imp) {
    imp.motor.flying = false;
    imp.farTime = 0;
  },
  update(imp, dt) {
    const { config, motor } = imp;
    imp.facePlayer();
    if (!motor.onFloor) return null;
    imp.farTime = imp.playerDistance > config.farDistance ? imp.farTime + dt : 0;
    if (imp.farTime >= config.farTime) {
      imp.dropPlan();
      return 'hover';
    }
    if (!imp.choosePlan()) {
      const direction = imp.ringDirection();
      motor.walk(direction && imp.canWalk(direction) ? direction * config.walkSpeed * 0.7 : 0, dt);
      return null;
    }
    if (imp.plan === 'spit' || imp.plan === 'volley' || imp.plan === 'pyre') return imp.plan;
    if (imp.plan === 'smash' && imp.canSmash()) return 'smash';
    const level = Math.abs(imp.parts.player.y - imp.y) < 20;
    if (imp.plan === 'spin' && level && imp.playerDistance < config.spinMove.distance) return 'spin';
    if (level && imp.playerDistance < config.punch.range + 10) return 'punch';
    imp.planTime += dt;
    const blocked = !imp.canWalk(imp.facing);
    motor.walk(blocked ? 0 : imp.facing * config.walkSpeed, dt);
    if (imp.planTime < config.planTime && !blocked) return null;
    // Não alcança a pé: desiste da vez e, se há um obstáculo, passa voando.
    imp.dropPlan();
    return blocked ? 'hover' : null;
  },
};
