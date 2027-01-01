import type { ShieldState } from './types';

/** Corre com o escudo na frente e atropela. Pule por cima ou apare; se ele bater na parede, fica tonto. */
export const BashState: ShieldState = {
  name: 'bash',
  enter(bearer) {
    bearer.beginAttack(bearer.config.bash, 'heavy');
  },
  update(bearer, dt) {
    const { config, motor } = bearer;
    bearer.advanceAttack(dt);
    if (bearer.attackPhase !== 'active') {
      motor.walk(0, dt);
      return bearer.isAttackDone ? 'guard' : null;
    }
    if (!bearer.canWalk(bearer.facing)) {
      motor.velocityX = 0;
      bearer.parts.bus.emit('enemy:slam', { x: bearer.x + bearer.facing * 14, y: bearer.y, small: true });
      bearer.stun(config.bashRun.crashStun);
      return null;
    }
    motor.walk(bearer.facing * config.bashRun.speed, dt, 1400);
    // Acertou: o tranco acaba com a corrida.
    if (bearer.strike()) bearer.beginAttack({ ...config.bash, active: 0 }, 'heavy', 0);
    return null;
  },
  exit(bearer) {
    bearer.endAttack();
    bearer.takeRest();
  },
};
