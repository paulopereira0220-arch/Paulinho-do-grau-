import { tryActions } from './transitions';
import type { PlayerState } from './types';

/** Diferente do primeiro pulo, soltar o botão não corta a subida: um toque já basta. */
export const DoubleJumpState: PlayerState = {
  name: 'doubleJump',
  enter({ motor, bus }) {
    motor.airJump();
    bus.emit('player:jumped', { double: true });
  },
  update(context, dt) {
    const { input, motor } = context;
    motor.run(input.moveX, dt);
    return tryActions(context) ?? (motor.velocityY >= 0 ? 'fall' : null);
  },
};
