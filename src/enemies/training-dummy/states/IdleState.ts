import type { DummyState } from './types';

export const IdleState: DummyState = {
  name: 'idle',
  enter(dummy) {
    dummy.nearTime = 0;
  },
  update(dummy, dt) {
    if (!dummy.attacks || dummy.playerDistance() > dummy.config.attackDistance) {
      dummy.nearTime = 0;
      return null;
    }
    dummy.facePlayer();
    // A espera só conta com o jogador por perto, para dar tempo de ele se posicionar.
    dummy.nearTime += dt;
    return dummy.nearTime >= dummy.config.attackDelay ? 'attack' : null;
  },
};
