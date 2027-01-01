import type Phaser from 'phaser';
import { TEXTURES } from './placeholderTextures';

/** Fundo em camadas que andam em velocidades diferentes. */
export class Backdrop {
  private readonly sky: Phaser.GameObjects.Image;
  private readonly layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[];

  constructor(scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    this.sky = scene.add
      .image(width / 2, 0, TEXTURES.sky)
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(-30);
    this.layers = [
      { key: TEXTURES.far, factor: 0.15, depth: -20 },
      { key: TEXTURES.near, factor: 0.4, depth: -10 },
    ].map(({ key, factor, depth }) => ({
      factor,
      sprite: scene.add.tileSprite(0, 0, width, height, key).setOrigin(0).setScrollFactor(0).setDepth(depth),
    }));
  }

  update(scrollX: number): void {
    for (const { sprite, factor } of this.layers) sprite.tilePositionX = Math.round(scrollX * factor);
  }

  destroy(): void {
    this.sky.destroy();
    for (const { sprite } of this.layers) sprite.destroy();
  }
}
