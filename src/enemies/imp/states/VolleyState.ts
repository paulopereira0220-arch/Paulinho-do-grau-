import type { ImpState } from './types';

/** Três bolas de fogo em leque. A resposta é passar entre elas, cortar a do meio ou aparar. */
export const VolleyState: ImpState = {
  name: 'volley',
  enter(imp) {
    imp.facePlayer();
    const { windup, recovery } = imp.config.volley;
    imp.beginAttack({ ...imp.config.punch, damage: 0, windup, active: 1 / 60, recovery });
  },
  update(imp, dt) {
    if (imp.isFlying) imp.motor.fly(0, 0, dt);
    else imp.motor.walk(0, dt);
    if (imp.attackPhase === 'windup') imp.facePlayer();
    if (imp.advanceAttack(dt)) {
      imp.spitCooldown = imp.config.spit.cooldown;
      const { shots, spread } = imp.config.volley;
      for (let i = 0; i < shots; i++) imp.shoot((i - (shots - 1) / 2) * spread);
    }
    if (!imp.isAttackDone) return null;
    return imp.isFlying ? 'hover' : 'prowl';
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
