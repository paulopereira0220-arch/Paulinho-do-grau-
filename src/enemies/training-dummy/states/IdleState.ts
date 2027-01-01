import type { DummyState } from './types';

export const IdleState: DummyState = {
  name: 'idle',
  update(dummy) {
    if (!dummy.attacks || dummy.playerDistance() > dummy.config.attackDistance) return null;
    dummy.facePlayer();
    return dummy.timeInState() >= dummy.config.attackDelay ? 'attack' : null;
  },
};
