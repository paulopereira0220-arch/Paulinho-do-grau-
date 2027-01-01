import { combatConfig } from '../../data';

// A cena do agarrão, igual para a regra, o Paulinho e o inimigo: corta as pernas, o corpo cai de cara
// e o Paulinho o levanta pela cabeça e bate no chão. Tudo é calculado pelo tempo desde o começo.

const { cutAt, fallenAt, slams } = combatConfig.grab;
/** Do quadril ao meio da cabeça, em pixels da tela. Quase igual em todos os inimigos. */
const HEAD_DISTANCE = 29;
/** Meia espessura de um corpo deitado. */
const THICKNESS = 12;
const DROP_TIME = 0.13;
const SLAM_TIME = 0.085;
/** Parte de cada subida em que a mão ainda está só segurando. */
const GRIP_PART = 0.3;
/** Quanto o corpo levanta: 0 = deitado, 1 = de pé. */
const LIFT = 0.76;

const part = (value: number, from: number, time: number): number => Math.min(1, Math.max(0, (value - from) / time));
export const LAST_SLAM = slams[slams.length - 1]!;

/** Altura da cabeça entre as pancadas: 0 = no chão, 1 = no alto. */
export function liftAt(time: number): number {
  const next = slams.findIndex((at) => time < at);
  if (next < 0 || time < fallenAt) return 0;
  const from = next === 0 ? fallenAt : slams[next - 1]!;
  const drop = slams[next]! - SLAM_TIME;
  if (time >= drop) return 1 - part(time, drop, SLAM_TIME) ** 2;
  const grip = (drop - from) * GRIP_PART;
  return 1 - (1 - part(time, from + grip, (drop - from - grip) * 0.75)) ** 3;
}

export interface VictimPose {
  /** Quadril em relação ao lugar do inimigo. `x` positivo é para longe do Paulinho. */
  hip: { x: number; y: number };
  /** Inclinação para o lado do Paulinho, em radianos: um quarto de volta é deitado de cara. */
  tilt: number;
}

/** `legs` é o tamanho das pernas na tela. */
export function victimPose(time: number, legs: number): VictimPose {
  const fallen = part(time, cutAt, DROP_TIME) ** 2;
  const toppled = part(time, cutAt + DROP_TIME * 0.6, fallenAt - cutAt - DROP_TIME * 0.6) ** 2;
  const lift = liftAt(time);
  const tilt = toppled * (1 - LIFT * lift) * (Math.PI / 2);
  return {
    hip: { x: -14 * lift, y: -legs * (1 - fallen) - THICKNESS * Math.sin(tilt) * fallen - 5 * lift },
    tilt,
  };
}

/** Nuca do inimigo, onde a mão segura, em relação ao lugar dele. */
export function gripPoint(time: number): { x: number; y: number } {
  const { hip, tilt } = victimPose(time, 0);
  const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
  return { x: hip.x - sin * HEAD_DISTANCE + cos * 8, y: hip.y - cos * HEAD_DISTANCE - sin * 8 };
}
