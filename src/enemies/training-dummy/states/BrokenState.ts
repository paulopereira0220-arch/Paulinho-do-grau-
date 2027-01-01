import type { DummyState } from './types';

/** Postura quebrada: pode ser executado até se recompor. */
export const BrokenState: DummyState = {
  name: 'broken',
  update(dummy) {
    return dummy.timeInState() >= dummy.config.brokenTime ? 'idle' : null;
  },
  exit(dummy) {
    dummy.recoverPosture();
  },
};
