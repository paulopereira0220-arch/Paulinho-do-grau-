import type { ImpState } from './types';

/** Salta em cima do jogador e esmaga o chão com a arma. A resposta é sair de baixo; depois ele demora a se erguer. */
export const SmashState: ImpState = {
  name: 'smash',
  enter(imp) {
    imp.facePlayer();
    const { smash, smashJump } = imp.config;
    imp.beginAttack({ ...smash, active: smashJump.time * 2 });
    imp.planTime = 0;
  },
  update(imp, dt) {
    const { smash, smashJump, gravity } = imp.config;
    const { motor } = imp;
    const landed = imp.planTime > 0;
    const released = imp.advanceAttack(dt);
    if (released && !landed) {
      imp.facePlayer();
      const speed = imp.playerDx / smashJump.time;
      motor.launch(Math.max(-smashJump.maxSpeed, Math.min(smashJump.maxSpeed, speed)), (-gravity * smashJump.time) / 2);
      return null;
    }
    if (imp.attackPhase === 'windup') {
      motor.walk(0, dt);
      return null;
    }
    if (!landed) {
      if (!motor.onFloor) return null;
      imp.planTime = 1;
      motor.velocityX = 0;
      imp.parts.bus.emit('enemy:slam', { x: imp.x + imp.facing * 16, y: imp.y, small: true });
      imp.beginAttack(smash, 'heavy', 0);
    }
    motor.walk(0, dt);
    if (imp.attackPhase === 'active') imp.strikeAround();
    return imp.isAttackDone ? 'prowl' : null;
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
