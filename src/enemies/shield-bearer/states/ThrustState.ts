import type { ShieldState } from './types';

/** Estocada por cima do escudo, às vezes duas. É o momento do aparo. */
export const ThrustState: ShieldState = {
  name: 'thrust',
  enter(bearer) {
    bearer.thrusts = 1;
    bearer.beginAttack(bearer.config.thrust, 'heavy');
  },
  update(bearer, dt) {
    bearer.motor.walk(0, dt);
    if (bearer.advanceAttack(dt)) bearer.motor.velocityX = bearer.facing * bearer.config.thrust.lunge;
    if (bearer.attackPhase === 'active') bearer.strike();
    if (bearer.attackPhase === 'recovery' && bearer.move === 'double' && bearer.thrusts === 1) {
      bearer.thrusts = 2;
      bearer.beginAttack(bearer.config.thrust, 'heavy', bearer.config.secondThrust.windup);
      return null;
    }
    return bearer.isAttackDone ? 'guard' : null;
  },
  exit(bearer) {
    bearer.endAttack();
    bearer.takeRest();
  },
};
