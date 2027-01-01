import type { State } from '../../../core/state-machine/StateMachine';
import type { FiendStateName } from '../../fiend/states/types';
import type { SharedStateName } from '../../shared/types';
import type { Widow } from '../Widow';

/** Perdeu metade da vida: grita, e daí em diante usa também os golpes de fúria. */
export const RoarState: State<Widow, FiendStateName | SharedStateName> = {
  name: 'roar',
  enter(widow) {
    widow.facePlayer();
    widow.isEnraged = true;
    widow.parts.bus.emit('enemy:roar', { x: widow.x, y: widow.y });
  },
  update(widow, dt) {
    widow.motor.walk(0, dt);
    return widow.timeInState() >= widow.plan.rage.roarTime ? 'stalk' : null;
  },
};
