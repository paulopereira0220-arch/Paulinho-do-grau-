import Phaser from 'phaser';
import type { AmbienceSpot } from './ambiencePlan';
import type { Wind } from './Wind';

export interface Point {
  x: number;
  y: number;
}
export interface Moment {
  wind: Wind;
  /** Segundos desde que a sala abriu. */
  time: number;
  dt: number;
  player: Point;
  /** Velocidade do Paulinho, para as correntes balançarem quando ele passa. */
  speed: number;
}
export interface Ornament {
  spot: AmbienceSpot;
  images: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle)[];
  update: (moment: Moment) => void;
}

/** Atrás dos personagens. */
export const BEHIND = -2;
/** Por cima do breu: o que brilha no escuro. */
export const SHINING = 8;

/** Pêndulo simples, empurrado pelo vento e por quem passa. */
export class Swing {
  private angle = 0;
  private speed = 0;

  constructor(private readonly force: number) {}

  update({ wind, dt, player, speed }: Moment, x: number, y: number): number {
    const touching = Math.abs(player.x - x) < 16 && Math.abs(player.y - 26 - y) < 46;
    const push = touching ? Phaser.Math.Clamp(-speed * 1.6, -420, 420) : 0;
    const rest = wind.sway(x, 1.4) * this.force;
    this.speed += ((rest - this.angle) * 14 - this.speed * 0.9 + push) * dt;
    this.angle = Phaser.Math.Clamp(this.angle + this.speed * dt, -38, 38);
    return this.angle;
  }
}

export const frameAt = (value: number, count: number): number => Math.floor(value) % count;
/** Tremor de chama, de -1 a 1. */
export const flicker = (time: number, seed: number): number =>
  Math.sin(time * 11 + seed * 40) * 0.6 + Math.sin(time * 27 + seed * 90) * 0.4;
