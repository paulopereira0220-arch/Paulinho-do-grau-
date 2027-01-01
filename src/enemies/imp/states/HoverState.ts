import type { ImpState } from './types';

/** Voando: plana a uma altura que o pulo simples alcança e escolhe entre mergulhar e cuspir fogo. */
export const HoverState: ImpState = {
  name: 'hover',
  enter(imp) {
    imp.motor.flying = true;
  },
  update(imp, dt) {
    const { config, motor } = imp;
    imp.facePlayer();
    const bob = Math.sin(imp.timeInState() * 3 + imp.rhythm) * 5;
    const target = imp.floorBelow() - config.flyHeight + bob;
    let climb = Math.max(-config.flySpeed, Math.min(config.flySpeed, (target - imp.y) * 4));
    let direction: number = imp.ringDirection();
    if (imp.choosePlan()) {
      if (imp.plan === 'spit' || imp.plan === 'volley' || imp.plan === 'pyre') return imp.plan;
      // Só mergulha depois de subir, para o aviso ser visto.
      if (imp.playerDistance < config.diveDistance && Math.abs(imp.y - target) < 14 && imp.seesPlayer()) return 'dive';
      direction = imp.facing;
      imp.planTime += dt;
      if (imp.planTime > config.planTime) imp.dropPlan();
    }
    // Contorna por cima as plataformas que estiverem no caminho.
    if (direction !== 0 && imp.hasLedgeAhead(direction)) climb = -config.flySpeed;
    motor.fly(direction * config.flySpeed, climb, dt);
    return null;
  },
};
