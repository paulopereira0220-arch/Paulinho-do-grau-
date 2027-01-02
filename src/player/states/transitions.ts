import type { PlayerContext, PlayerStateName } from './types';

// Saídas comuns a vários estados. Os comandos ficam guardados por um instante (inputBuffer),
// então apertar um pouquinho antes da hora também funciona.

export function tryDash({ config, input, motor }: PlayerContext): PlayerStateName | null {
  if (!motor.canDash || !input.wasPressedWithin('dash', config.inputBuffer)) return null;
  input.consume('dash');
  return 'dash';
}

export function tryJump(
  { config, input, motor, abilities }: PlayerContext,
  buffer = config.inputBuffer,
): PlayerStateName | null {
  if (!input.wasPressedWithin('jump', buffer)) return null;
  const canDouble =
    abilities.hasAbility('doubleJump') && (motor.canLateJump || (!motor.canGroundJump && motor.canAirJump));
  const next = canDouble ? 'doubleJump' : motor.canGroundJump ? 'jump' : null;
  if (next) input.consume('jump');
  return next;
}

export function tryDimensional({ config, input, combat, bus }: PlayerContext): PlayerStateName | null {
  if (!input.wasPressedWithin('dimensional', config.inputBuffer)) return null;
  input.consume('dimensional');
  if (combat.vitals.spendFervor(combat.config.dimensional.cost)) return 'dimensional';
  bus.emit('player:denied');
  return null;
}

export function tryParry({ config, input }: PlayerContext): PlayerStateName | null {
  if (!input.wasPressedWithin('parry', config.inputBuffer)) return null;
  input.consume('parry');
  return 'parry';
}

export function tryAttack({ config, input, motor, combat }: PlayerContext): PlayerStateName | null {
  if (!input.wasPressedWithin('attack', config.inputBuffer)) return null;
  input.consume('attack');
  if (!motor.onFloor) return 'airAttack';
  return combat.findExecutable() ? 'execute' : 'attack';
}

export function tryHeal({ config, input, motor, combat }: PlayerContext): PlayerStateName | null {
  if (!motor.onFloor || !input.wasPressedWithin('heal', config.inputBuffer)) return null;
  input.consume('heal');
  return combat.vitals.canDrink ? 'heal' : null;
}

export function tryGrab(
  { config, input, motor, combat }: PlayerContext,
  buffer = config.inputBuffer,
): PlayerStateName | null {
  if (!motor.onFloor || !input.wasPressedWithin('grab', buffer)) return null;
  input.consume('grab');
  return combat.canGrab ? 'grab' : null;
}

/** Sem arco, ou com a corda ainda voltando, o toque não faz nada. */
export function tryShoot({ config, input, combat }: PlayerContext): PlayerStateName | null {
  if (!input.wasPressedWithin('shoot', config.inputBuffer) || !combat.canShoot) return null;
  input.consume('shoot');
  return 'shoot';
}

/** Tudo o que se pode fazer a partir de um estado livre (parado, correndo, pulando ou caindo). */
export function tryActions(context: PlayerContext): PlayerStateName | null {
  return (
    tryDash(context) ??
    tryJump(context) ??
    tryParry(context) ??
    tryDimensional(context) ??
    tryGrab(context) ??
    tryAttack(context) ??
    tryShoot(context) ??
    tryHeal(context)
  );
}

/** Estado natural para quem acabou uma ação. */
export function settle({ input, motor }: PlayerContext): PlayerStateName {
  if (!motor.onFloor) return 'fall';
  return input.moveX !== 0 ? 'run' : 'idle';
}
