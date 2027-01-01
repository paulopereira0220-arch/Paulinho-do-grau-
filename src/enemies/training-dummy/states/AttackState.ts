import type { DummyState } from './types';

/** Ergue o braço com um brilho laranja de aviso e então bate. */
export const AttackState: DummyState = {
  name: 'attack',
  enter(dummy) {
    dummy.facePlayer();
    dummy.startSwing();
  },
  update(dummy, dt) {
    dummy.timeline?.advance(dt);
    if (dummy.timeline?.phase === 'active') dummy.strike();
    return dummy.timeline?.isDone ? 'idle' : null;
  },
  exit(dummy) {
    dummy.timeline = null;
  },
};
