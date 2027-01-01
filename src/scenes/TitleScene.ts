import Phaser from 'phaser';
import { GameCamera } from '../core/GameCamera';
import { Backdrop } from '../world/Backdrop';
import { Wind } from '../world/scenery/Wind';
import { createPlaceholderTextures } from '../world/placeholderTextures';

/** Só o cenário da tela de título; os botões ficam em ui/TitleScreen. */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';
  private readonly wind = new Wind();
  private backdrop!: Backdrop;
  private scroll = 0;

  constructor() {
    super(TitleScene.KEY);
  }

  create(): void {
    createPlaceholderTextures(this.textures);
    GameCamera.install(this);
    this.backdrop = new Backdrop(this);
    const restart = () => this.scene.restart();
    this.scale.on(Phaser.Scale.Events.RESIZE, restart);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, restart));
  }

  override update(_time: number, delta: number): void {
    this.scroll += delta * 0.02;
    this.wind.update(delta / 1000);
    this.backdrop.update(this.scroll, this.wind);
  }
}
