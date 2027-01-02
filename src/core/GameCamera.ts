import Phaser from 'phaser';
import { cameraConfig } from '../data';
import { snap } from './pixelSnap';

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
  /** Aproximação das cenas: 1 = normal, 2 = tudo com o dobro do tamanho. */
  private closeUp = 1;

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

  setCloseUp(scene: Phaser.Scene, amount: number): void {
    if (amount === this.closeUp) return;
    this.closeUp = amount;
    this.fit(scene);
  }

  get closeness(): number {
    return this.closeUp;
  }

  fit(scene: Phaser.Scene): void {
    this.setSize(scene.scale.width, scene.scale.height).setZoom(
      (scene.scale.height / cameraConfig.viewHeight) * this.closeUp,
    );
  }

  get viewWidth(): number {
    return this.width / this.zoom;
  }

  get viewHeight(): number {
    return this.height / this.zoom;
  }

  override preRender(): void {
    // O Phaser corta a posição da câmera no pixel do jogo; aqui ela encaixa no pixel da tela, junto com os personagens.
    this.setScroll(snap(this.scrollX), snap(this.scrollY)).setRoundPixels(false);
    super.preRender();
    this.setRoundPixels(true);
    Object.assign(this, { renderRoundPixels: Number.isInteger(this.zoom) });
    // Ele também calcula a área visível a partir do meio; aqui a ampliação parte do canto.
    this.worldView.setTo(this.scrollX, this.scrollY, this.viewWidth, this.viewHeight);
  }
}
