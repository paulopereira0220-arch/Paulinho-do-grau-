import type { ImpState } from './types';

/** Mergulho em diagonal com o punho na frente. Se errar, se estatela e fica atordoado. */
export const DiveState: ImpState = {
  name: 'dive',
  enter(imp) {
    imp.facePlayer();
    imp.beginAttack(imp.config.dive);
  },
  update(imp, dt) {
    const { config, motor, parts } = imp;
    if (imp.advanceAttack(dt)) {
      imp.facePlayer();
      const dx = parts.player.x - imp.x;
      // Nunca reto demais: sempre desce em diagonal até o chão.
      const dy = Math.max(Math.abs(dx) * 0.45, parts.player.y - 16 - imp.y, 20);
      const distance = Math.hypot(dx, dy);
      motor.launch((dx / distance) * config.diveSpeed, (dy / distance) * config.diveSpeed);
    }
    if (imp.attackPhase === 'windup') {
      // Recua um pouco e sobe: é o aviso.
      motor.fly(-imp.facing * 24, -14, dt);
      return null;
    }
    if (imp.strike()) return 'laugh';
    const crashed = motor.body.onFloor || parts.solidAt(imp.x + imp.facing * 10, imp.y - 10);
    if (crashed || imp.isAttackDone) imp.stun(config.missStun);
    return null;
  },
  exit(imp) {
    imp.endAttack();
    imp.dropPlan();
  },
};
