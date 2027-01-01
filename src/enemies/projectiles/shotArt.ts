import type Phaser from 'phaser';
import { TEXTURES } from '../../world/placeholderTextures';
import { GEYSER_FRAME, GEYSER_FRAMES, PROJECTILE_FRAME, PROJECTILE_FRAMES } from './projectileArt';
import sheet from './shots.webp';

/** Caveiras, ácido, colunas de ácido e o montinho de terra dos monstros do Vale. */
let image: HTMLImageElement;

export async function loadShotArt(): Promise<void> {
  image = new Image();
  image.src = sheet;
  await image.decode();
}

export function createShotTextures(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists(TEXTURES.fiendShots)) return;
  const texture = textures.addImage(TEXTURES.fiendShots, image)!;
  const { width, height } = PROJECTILE_FRAME;
  for (let i = 0; i < PROJECTILE_FRAMES; i++) {
    texture.add(`skull-${i}`, 0, i * width, 0, width, height);
    texture.add(`acid-${i}`, 0, (i + PROJECTILE_FRAMES) * width, 0, width, height);
  }
  const column = GEYSER_FRAME;
  for (let i = 0; i < GEYSER_FRAMES; i++)
    texture.add(`geyser-${i}`, 0, i * column.width, height, column.width, column.height);
  for (let i = 0; i < 3; i++)
    texture.add(`mound-${i}`, 0, (i + GEYSER_FRAMES) * column.width, height, column.width, column.height);
}
