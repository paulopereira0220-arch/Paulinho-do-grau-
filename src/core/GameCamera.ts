import Phaser from 'phaser';
import { cameraConfig } from '../data';

/** Pedaço do mundo que cabe na tela, em pixels do jogo. */
export function viewOf(scene: Phaser.Scene): { width: number; height: number } {
  const { width, height } = scene.scale;
  return { width: (width * cameraConfig.viewHeight) / height, height: cameraConfig.viewHeight };
}

/**
 * A tela pode ter mais pixels do que o jogo (ver Resolution em App.ts). A câmera amplia tudo a partir do canto,
 * então o resto do código continua pensando em pixels do jogo.
 */
export class GameCamera extends Phaser.Cameras.Scene2D.Camera {
  /** Troca a câmera padrão da cena por esta. */
  static install(scene: Phaser.Scene): GameCamera {
    const camera = new GameCamera(0, 0, 1, 1);
    camera.setScene(scene);
    camera.setOrigin(0).setRoundPixels(true);
    scene.cameras.remove(scene.cameras.main);
    scene.cameras.addExisting(camera, true);
    camera.fit(scene);
    return camera;
  }

  fit(scene: Phaser.Scene): void {
    this.setSize(scene.scale.width, scene.scale.height).setZoom(scene.scale.height / cameraConfig.viewHeight);
  }

  get viewWidth(): number {
    return this.width / this.zoom;
  }

  get viewHeight(): number {
    return this.height / this.zoom;
  }

  override preRender(): void {
    // O Phaser calcula a área visível a partir do meio; aqui a ampliação parte do canto.
    super.preRender();
    this.worldView.setTo(this.scrollX, this.scrollY, this.viewWidth, this.viewHeight);
  }
}
