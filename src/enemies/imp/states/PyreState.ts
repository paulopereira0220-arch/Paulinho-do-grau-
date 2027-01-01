import type { ImpState } from './types';

/** Ergue o cajado e o chão explode embaixo do jogador, e depois para onde ele correria. A resposta é recuar na direção dele. */
export const PyreState: ImpState = {
  name: 'pyre',
  enter(imp) {
    imp.facePlayer();
    const { windup, recovery } = imp.config.pyre;
    imp.beginAttack({ ...imp.config.punch, damage: 0, windup, active: 1 / 60, recovery });
  },
  update(imp, dt) {
    if (imp.isFlying) imp.motor.fly(0, 0, dt);
    else imp.motor.walk(0, dt);
    if (imp.attackPhase === 'windup') imp.facePlayer();
    if (imp.advanceAttack(dt)) {
      imp.spitCooldown = imp.config.spit.cooldown;
      const { count, spacing, every, damage } = imp.config.pyre;
      const { player, projectiles } = imp.parts;
      const floor = imp.floorUnder(player.x, player.y);
      for (let i = 0; i < count; i++)
        projectiles.erupt(imp, player.x + imp.facing * i * spacing, floor, i * every, { damage });
    }
    if (!imp.isAttackDone) return null;
    return imp.isFlying ? 'hover' : 'prowl';
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
