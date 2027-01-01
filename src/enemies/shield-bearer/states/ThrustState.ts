import type { ShieldState } from './types';

/** Estocada por cima do escudo. É o momento do aparo. */
export const ThrustState: ShieldState = {
  name: 'thrust',
  enter(bearer) {
    bearer.beginAttack(bearer.config.thrust, 'heavy');
  },
  update(bearer, dt) {
    bearer.motor.walk(0, dt);
    if (bearer.advanceAttack(dt)) bearer.motor.velocityX = bearer.facing * bearer.config.thrust.lunge;
    if (bearer.attackPhase === 'active') bearer.strike();
    return bearer.isAttackDone ? 'guard' : null;
  },
  exit(bearer) {
    bearer.endAttack();
    bearer.takeRest();
  },
};
