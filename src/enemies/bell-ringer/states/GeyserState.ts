import type { RingerState } from './types';

/** Crava as garras no chão e o sangue sai em colunas em volta do jogador. Há espaço entre elas. */
export const GeyserState: RingerState = {
  name: 'geyser',
  enter(ringer) {
    ringer.facePlayer();
    const { windup, recovery } = ringer.config.geyser;
    ringer.beginAttack({ ...ringer.config.hammer, windup, active: 0.1, recovery }, 'heavy');
  },
  update(ringer, dt) {
    ringer.motor.walk(0, dt);
    if (ringer.advanceAttack(dt)) {
      const { count, rageCount, spacing, every } = ringer.config.geyser;
      const { player, projectiles } = ringer.parts;
      ringer.slam();
      for (let i = 0; i < (ringer.isEnraged ? rageCount : count); i++) {
        // No meio, depois um de cada lado, cada vez mais longe.
        const side = i % 2 ? ringer.facing : -ringer.facing;
        projectiles.erupt(ringer, player.x + side * Math.ceil(i / 2) * spacing, ringer.y, i * every);
      }
    }
    return ringer.isAttackDone ? 'stalk' : null;
  },
  exit(ringer) {
    ringer.endAttack();
    ringer.takeRest();
  },
};
