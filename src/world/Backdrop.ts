import type Phaser from 'phaser';
import { TEXTURES } from './placeholderTextures';

const FOG_Y = 196;
const FOG_HEIGHT = 128;
const FOG_SPEED = 7; // pixels por segundo

/** Fundo em camadas que andam em velocidades diferentes, com névoa passando entre elas. */
export class Backdrop {
  private readonly fixed: Phaser.GameObjects.Image[];
  private readonly layers: { sprite: Phaser.GameObjects.TileSprite; factor: number; drift: number }[];
  private time = 0;

  constructor(scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    this.fixed = [
      scene.add
        .image(width / 2, 0, TEXTURES.sky)
        .setOrigin(0.5, 0)
        .setDepth(-30),
      scene.add.image(0, 0, TEXTURES.vignette).setOrigin(0).setDisplaySize(width, height).setDepth(50),
    ];
    const layer = (key: string, factor: number, depth: number, drift = 0, y = 0, tall = height, alpha = 1) => ({
      factor,
      drift,
      sprite: scene.add.tileSprite(0, y, width, tall, key).setOrigin(0).setDepth(depth).setAlpha(alpha),
    });
    this.layers = [
      layer(TEXTURES.far, 0.12, -25),
      layer(TEXTURES.middle, 0.35, -20),
      layer(TEXTURES.fog, 0.4, -18, FOG_SPEED, FOG_Y, FOG_HEIGHT, 0.16),
      layer(TEXTURES.near, 0.6, -15),
      layer(TEXTURES.fog, 0.7, -12, -FOG_SPEED * 1.7, FOG_Y + 26, FOG_HEIGHT, 0.12),
    ];
    for (const object of [...this.fixed, ...this.layers.map(({ sprite }) => sprite)]) object.setScrollFactor(0);
  }

  update(scrollX: number, dt: number): void {
    this.time += dt;
    for (const { sprite, factor, drift } of this.layers) {
      sprite.tilePositionX = Math.round(scrollX * factor + this.time * drift);
    }
  }

  destroy(): void {
    for (const image of this.fixed) image.destroy();
    for (const { sprite } of this.layers) sprite.destroy();
  }
}
