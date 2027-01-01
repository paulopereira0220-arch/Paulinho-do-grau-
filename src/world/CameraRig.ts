import type Phaser from 'phaser';
import { cameraConfig } from '../data';
import { clampScroll, smooth } from './cameraMath';

/** Câmera que segue um ponto com suavidade e não mostra nada fora da sala. */
export class CameraRig {
  private x = 0;
  private y = 0;

  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly room: { width: number; height: number },
  ) {}

  snapTo(x: number, y: number): void {
    ({ x: this.x, y: this.y } = this.target(x, y));
    this.write(x, y);
  }

  follow(x: number, y: number, dt: number): void {
    const target = this.target(x, y);
    this.x = smooth(this.x, target.x, cameraConfig.followTime, dt);
    this.y = smooth(this.y, target.y, cameraConfig.followTime, dt);
    this.write(x, y);
  }

  private target(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.camera;
    return {
      x: clampScroll(x - width / 2, width, this.room.width),
      y: clampScroll(y + cameraConfig.focusOffsetY - height / 2, height, this.room.height + cameraConfig.bottomMargin),
    };
  }

  private write(x: number, y: number): void {
    // Arredonda junto com o personagem; separados, ele tremeria 1 pixel ao correr.
    this.camera.setScroll(Math.round(x) - Math.round(x - this.x), Math.round(y) - Math.round(y - this.y));
  }
}
