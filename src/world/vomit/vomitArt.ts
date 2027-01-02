import type Phaser from 'phaser';
import { VOMIT_THEMES, type VomitTheme } from '../roomData';
import belfryFar from './images/belfry-far.webp';
import belfryMid from './images/belfry-mid.webp';
import belfryNear from './images/belfry-near.webp';
import belfrySky from './images/belfry-sky.webp';
import belfryTiles from './images/belfry-tiles.webp';
import fountainFar from './images/fountain-far.webp';
import fountainMid from './images/fountain-mid.webp';
import fountainNear from './images/fountain-near.webp';
import fountainTiles from './images/fountain-tiles.webp';
import props from './images/props.webp';
import terraceClouds from './images/terrace-clouds.webp';
import terraceFar from './images/terrace-far.webp';
import terraceMid from './images/terrace-mid.webp';
import terraceNear from './images/terrace-near.webp';
import terraceSky from './images/terrace-sky.webp';
import terraceTiles from './images/terrace-tiles.webp';
import atlas from './propsAtlas.json';

export type VomitLayer = 'sky' | 'clouds' | 'far' | 'mid' | 'near';
export type VomitProp = keyof typeof atlas;
export const VOMIT_PROPS = 'vomit-props';
export const vomitLayer = (theme: VomitTheme, layer: string): string => `vomit-${theme}-${layer}`;

const LAYERS: Record<VomitTheme, Partial<Record<VomitLayer, string>>> = {
  terrace: { sky: terraceSky, clouds: terraceClouds, far: terraceFar, mid: terraceMid, near: terraceNear },
  belfry: { sky: belfrySky, far: belfryFar, mid: belfryMid, near: belfryNear },
  fountain: { far: fountainFar, mid: fountainMid, near: fountainNear },
};
const TILES: Record<VomitTheme, string> = { terrace: terraceTiles, belfry: belfryTiles, fountain: fountainTiles };

const images = new Map<string, HTMLImageElement>();

export async function loadVomitArt(): Promise<void> {
  const load = async (key: string, url: string) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(key, image);
  };
  await Promise.all([
    load(VOMIT_PROPS, props),
    ...VOMIT_THEMES.flatMap((theme) => [
      load(`tiles-${theme}`, TILES[theme]),
      ...Object.entries(LAYERS[theme]).map(([layer, url]) => load(vomitLayer(theme, layer), url)),
    ]),
  ]);
}

/** Pedras e fundo de um ambiente. */
export function createVomitTextures(textures: Phaser.Textures.TextureManager, theme: VomitTheme): void {
  const keys = [`tiles-${theme}`, ...Object.keys(LAYERS[theme]).map((layer) => vomitLayer(theme, layer))];
  for (const key of keys) if (!textures.exists(key)) textures.addImage(key, images.get(key)!);
}

/** Enfeites dos três ambientes. */
export function createVomitProps(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists(VOMIT_PROPS)) return;
  const sheet = textures.addImage(VOMIT_PROPS, images.get(VOMIT_PROPS)!)!;
  for (const [name, { w, h, at }] of Object.entries(atlas))
    at.forEach(([x, y], i) => sheet.add(`${name}-${i}`, 0, x!, y!, w, h));
}

export const vomitFrames = (name: VomitProp): number => atlas[name].at.length;
