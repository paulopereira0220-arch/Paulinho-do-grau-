import { combatConfig } from '../../data';

// A cena do agarrão, igual para a regra, o Paulinho e o inimigo: corta as pernas, o corpo cai de cara
// e o Paulinho o levanta pela cabeça e bate no chão. Tudo é calculado pelo tempo desde o começo.

const { cutAt, fallenAt, slams } = combatConfig.grab;
/** Medidas de um corpo para a cena, em pixels da tela. */
export interface GrabShape {
  /** Nuca em relação ao quadril, com ele de pé: `x` para a frente, `y` para cima. */
  head: { x: number; y: number };
  /** Inclinação caído e inclinação erguido pela cabeça, em radianos. */
  lay: number;
  raise: number;
  /** Do quadril ao chão: caído de cara, e caído de barriga. */
  thick: number;
  belly: number;
}
/** Os inimigos de duas pernas do primeiro mundo, quase do mesmo tamanho: caem de cara no chão. */
export const UPRIGHT: GrabShape = {
  head: { x: -8, y: 29 },
  lay: Math.PI / 2,
  raise: 0.24 * (Math.PI / 2),
  thick: 12,
  belly: 0,
};
const DROP_TIME = 0.13;
const SLAM_TIME = 0.085;
/** Parte de cada subida em que a mão ainda está só segurando. */
const GRIP_PART = 0.3;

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

/** Quanto um corpo maior precisa ficar mais longe do que os comuns, para a cabeça cair no mesmo lugar. */
export const grabGap = ({ head, lay }: GrabShape): number =>
  head.y * Math.sin(lay) + head.x * Math.cos(lay) - UPRIGHT.head.y;

/** `legs` é o tamanho das pernas na tela. */
export function victimPose(time: number, legs: number, { lay, raise, thick, belly }: GrabShape): VictimPose {
  const fallen = part(time, cutAt, DROP_TIME) ** 2;
  const toppled = part(time, cutAt + DROP_TIME * 0.6, fallenAt - cutAt - DROP_TIME * 0.6) ** 2;
  const lift = liftAt(time);
  const tilt = toppled * (lay + (raise - lay) * lift);
  return {
    hip: {
      x: -14 * lift,
      y: -legs * (1 - fallen) - (thick * Math.sin(Math.max(0, tilt)) + belly * Math.cos(tilt)) * fallen - 5 * lift,
    },
    tilt,
  };
}

/** Nuca do inimigo, onde a mão segura, em relação ao lugar dele. */
export function gripPoint(time: number, shape: GrabShape): { x: number; y: number } {
  const { hip, tilt } = victimPose(time, 0, shape);
  const { head } = shape;
  const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
  return { x: hip.x - sin * head.y - cos * head.x, y: hip.y - cos * head.y + sin * head.x };
}
