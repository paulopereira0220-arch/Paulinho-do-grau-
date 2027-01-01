import type { PlayerContext, PlayerStateName } from './types';

// Saídas comuns a vários estados. Os comandos ficam guardados por um instante (inputBuffer),
// então apertar um pouquinho antes da hora também funciona.

export function tryDash({ config, input, motor }: PlayerContext): PlayerStateName | null {
  if (!motor.canDash || !input.wasPressedWithin('dash', config.inputBuffer)) return null;
  input.consume('dash');
  return 'dash';
}

export function tryJump({ config, input, motor, abilities }: PlayerContext): PlayerStateName | null {
  if (!input.wasPressedWithin('jump', config.inputBuffer)) return null;
  const next = motor.canGroundJump
    ? 'jump'
    : motor.canAirJump && abilities.hasAbility('doubleJump')
      ? 'doubleJump'
      : null;
  if (next) input.consume('jump');
  return next;
}

/** Estado natural para quem acabou uma ação. */
export function settle({ input, motor }: PlayerContext): PlayerStateName {
  if (!motor.onFloor) return 'fall';
  return input.moveX !== 0 ? 'run' : 'idle';
}
