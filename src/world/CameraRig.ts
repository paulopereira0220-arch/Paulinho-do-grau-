import type { GameCamera } from '../core/GameCamera';
import { cameraConfig } from '../data';
import { clampScroll, smooth } from './cameraMath';

/** Câmera que segue um ponto com suavidade, mostra mais do que vem pela frente e não sai da sala. */
export class CameraRig {
  private x = 0;
  private y = 0;
  private ahead = 0;

  constructor(
    private readonly camera: GameCamera,
    private readonly room: { width: number; height: number },
  ) {}

  snapTo(x: number, y: number, facing: 1 | -1): void {
    this.ahead = facing * cameraConfig.lookAhead;
    ({ x: this.x, y: this.y } = this.target(x, y));
    this.write(x, y);
  }

  follow(x: number, y: number, facing: 1 | 0 | -1, dt: number, shake: { x: number; y: number }): void {
    this.ahead = smooth(this.ahead, facing * cameraConfig.lookAhead, cameraConfig.lookAheadTime, dt);
    const target = this.target(x, y);
    this.x = smooth(this.x, target.x, cameraConfig.followTime, dt);
    this.y = smooth(this.y, target.y, cameraConfig.followTime, dt);
    this.write(x, y, shake);
  }

  private target(x: number, y: number): { x: number; y: number } {
    const { viewWidth: width, viewHeight: height } = this.camera;
    return {
      x: clampScroll(x + this.ahead - width / 2, width, this.room.width),
      y: clampScroll(y + cameraConfig.focusOffsetY - height / 2, height, this.room.height + cameraConfig.bottomMargin),
    };
  }

  private write(x: number, y: number, shake = { x: 0, y: 0 }): void {
    // Arredonda junto com o personagem; separados, ele tremeria 1 pixel ao correr.
    this.camera.setScroll(
      Math.round(x) - Math.round(x - this.x) + shake.x,
      Math.round(y) - Math.round(y - this.y) + shake.y,
    );
  }
}
