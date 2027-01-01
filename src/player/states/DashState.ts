import { settle, tryJump } from './transitions';
import type { PlayerState } from './types';

export const DashState: PlayerState = {
  name: 'dash',
  enter({ input, motor, bus }) {
    motor.startDash(input.moveX);
    bus.emit('player:dashed');
  },
  update(context) {
    // Pular cancela o dash, mas ele não pode ser interrompido por outro dash.
    return tryJump(context) ?? (context.motor.isDashing ? null : settle(context));
  },
  exit({ motor }) {
    motor.endDash();
  },
};
