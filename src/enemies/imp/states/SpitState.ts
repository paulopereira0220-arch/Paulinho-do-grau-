import type { ImpState } from './types';

/** A boca ou o cajado brilha e então sai a bola de fogo. Serve no chão e no ar. */
export const SpitState: ImpState = {
  name: 'spit',
  enter(imp) {
    imp.facePlayer();
    const { windup, recovery } = imp.config.spit;
    imp.beginAttack({ ...imp.config.punch, damage: 0, windup, active: 1 / 60, recovery });
  },
  update(imp, dt) {
    const { motor, parts } = imp;
    if (imp.isFlying) motor.fly(0, 0, dt);
    else motor.walk(0, dt);
    if (imp.attackPhase === 'windup') imp.facePlayer();
    if (imp.advanceAttack(dt)) {
      imp.spitCooldown = imp.config.spit.cooldown;
      const { x, y } = parts.player;
      const { shotFrom } = imp.config;
      parts.projectiles.shoot(imp, imp.x + imp.facing * shotFrom.x, imp.y + shotFrom.y, { x, y: y - 20 });
    }
    if (!imp.isAttackDone) return null;
    return imp.isFlying ? 'hover' : 'prowl';
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
