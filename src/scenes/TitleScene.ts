import Phaser from 'phaser';
import { createPlaceholderTextures } from '../world/placeholderTextures';

/** Enquanto a tela de início aparece (ui/title), prepara os desenhos do jogo. */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';

  constructor() {
    super(TitleScene.KEY);
  }

  create(): void {
    createPlaceholderTextures(this.textures);
  }
}
