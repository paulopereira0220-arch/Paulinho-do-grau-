import type Phaser from 'phaser';
import { VALE_THEMES, type ValeTheme } from '../roomData';
import nest from './images/nest.webp';
import props from './images/props.webp';
import swampCanopy from './images/swamp-canopy.webp';
import swampFar from './images/swamp-far.webp';
import swampMid from './images/swamp-mid.webp';
import swampNear from './images/swamp-near.webp';
import swampTiles from './images/swamp-tiles.webp';
import titansFar from './images/titans-far.webp';
import titansMid from './images/titans-mid.webp';
import titansNear from './images/titans-near.webp';
import titansTiles from './images/titans-tiles.webp';
import waxcaveFar from './images/waxcave-far.webp';
import waxcaveMid from './images/waxcave-mid.webp';
import waxcaveNear from './images/waxcave-near.webp';
import waxcaveTiles from './images/waxcave-tiles.webp';
import atlas from './propsAtlas.json';

/** Cada camada tem 1024 x 448 pontos e se repete de lado. `ground` é a linha do chão pintado. */
export const VALE_LAYER = { width: 1024, height: 448, ground: 392 } as const;
export type ValeLayer = 'far' | 'canopy' | 'mid' | 'near';
export type ValeProp = keyof typeof atlas;
/** Enfeites do ninho da Viúva. */
export const NEST = 'vale-nest';
export const VALE_PROPS = 'vale-props';
export const valeLayer = (theme: ValeTheme, layer: ValeLayer): string => `vale-${theme}-${layer}`;

const LAYERS: Record<ValeTheme, Partial<Record<ValeLayer, string>>> = {
  swamp: { far: swampFar, canopy: swampCanopy, mid: swampMid, near: swampNear },
  waxcave: { far: waxcaveFar, mid: waxcaveMid, near: waxcaveNear },
  titans: { far: titansFar, mid: titansMid, near: titansNear },
};
const TILES: Record<ValeTheme, string> = { swamp: swampTiles, waxcave: waxcaveTiles, titans: titansTiles };

const images = new Map<string, HTMLImageElement>();

export async function loadValeArt(): Promise<void> {
  const load = async (key: string, url: string) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(key, image);
  };
  await Promise.all([
    load(VALE_PROPS, props),
    load(NEST, nest),
    ...VALE_THEMES.flatMap((theme) => [
      load(`tiles-${theme}`, TILES[theme]),
      ...Object.entries(LAYERS[theme]).map(([layer, url]) => load(valeLayer(theme, layer as ValeLayer), url)),
    ]),
  ]);
}

export function createValeTextures(textures: Phaser.Textures.TextureManager): void {
  for (const [key, image] of images) if (!textures.exists(key)) textures.addImage(key, image);
  cutNest(textures.get(NEST));
  const sheet = textures.get(VALE_PROPS);
  for (const [name, { w, h, at }] of Object.entries(atlas))
    at.forEach(([x, y], i) => {
      if (!sheet.has(`${name}-${i}`)) sheet.add(`${name}-${i}`, 0, x!, y!, w, h);
    });
}

/** Recorta a folha do ninho: 12 casulos em cima; embaixo, 2 teias e 6 quadros dos ovos. */
function cutNest(sheet: Phaser.Textures.Texture): void {
  if (sheet.has('web-0')) return;
  for (let i = 0; i < 12; i++) sheet.add(`cocoon-${i}`, 0, i * 64, 0, 64, 150);
  for (let i = 0; i < 2; i++) sheet.add(`web-${i}`, 0, i * 170, 150, 170, 130);
  for (let i = 0; i < 6; i++) sheet.add(`eggs-${i}`, 0, 344 + (i % 5) * 76, 150 + Math.floor(i / 5) * 54, 76, 54);
}

export const valeFrames = (name: ValeProp): number => atlas[name].at.length;
