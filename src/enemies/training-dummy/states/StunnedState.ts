import type { DummyState } from './types';

/** Teve o golpe aparado: fica aberto ao contra-ataque crítico. */
export const StunnedState: DummyState = {
  name: 'stunned',
  update(dummy) {
    return dummy.timeInState() >= dummy.config.stunTime ? 'idle' : null;
  },
};
