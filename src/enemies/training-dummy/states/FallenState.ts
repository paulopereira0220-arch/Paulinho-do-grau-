import type { DummyState } from './types';

/** Desmontado. Como é de treino, ele se remonta sozinho. */
export const FallenState: DummyState = {
  name: 'fallen',
  update(dummy) {
    return dummy.timeInState() >= dummy.config.fallenTime ? 'idle' : null;
  },
  exit(dummy) {
    dummy.rebuild();
  },
};
