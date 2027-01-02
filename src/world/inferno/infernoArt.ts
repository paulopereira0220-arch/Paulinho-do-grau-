import type Phaser from 'phaser';
import { INFERNO_THEMES, type InfernoTheme } from '../roomData';
import gateFar from './images/gate-far.webp';
import gateMid from './images/gate-mid.webp';
import gateNear from './images/gate-near.webp';
import gateSky from './images/gate-sky.webp';
import gateTiles from './images/gate-tiles.webp';
import lavaMid from './images/lava-mid.webp';
import lavaNear from './images/lava-near.webp';
import lavaPool from './images/lava-pool.webp';
import lavaSky from './images/lava-sky.webp';
import lavaTiles from './images/lava-tiles.webp';
import props from './images/props.webp';
import throneFar from './images/throne-far.webp';
import throneMid from './images/throne-mid.webp';
import throneNear from './images/throne-near.webp';
import throneTiles from './images/throne-tiles.webp';
import atlas from './propsAtlas.json';

export type InfernoProp = keyof typeof atlas;
export const INFERNO_PROPS = 'inferno-props';
/** A lava dos buracos da caverna: uma faixa que se repete. */
export const LAVA_POOL = 'inferno-lava-pool';
export const infernoLayer = (theme: InfernoTheme, layer: string): string => `inferno-${theme}-${layer}`;

const LAYERS: Record<InfernoTheme, Record<string, string>> = {
  gate: { sky: gateSky, far: gateFar, mid: gateMid, near: gateNear },
  lava: { sky: lavaSky, mid: lavaMid, near: lavaNear },
  throne: { far: throneFar, mid: throneMid, near: throneNear },
};
const TILES: Record<InfernoTheme, string> = { gate: gateTiles, lava: lavaTiles, throne: throneTiles };

const images = new Map<string, HTMLImageElement>();

export async function loadInfernoArt(): Promise<void> {
  const load = async (key: string, url: string) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(key, image);
  };
  await Promise.all([
    load(INFERNO_PROPS, props),
    load(LAVA_POOL, lavaPool),
    ...INFERNO_THEMES.flatMap((theme) => [
      load(`tiles-${theme}`, TILES[theme]),
      ...Object.entries(LAYERS[theme]).map(([layer, url]) => load(infernoLayer(theme, layer), url)),
    ]),
  ]);
}

/** Pedras e fundo de um ambiente. */
export function createInfernoTextures(textures: Phaser.Textures.TextureManager, theme: InfernoTheme): void {
  const keys = [`tiles-${theme}`, ...Object.keys(LAYERS[theme]).map((layer) => infernoLayer(theme, layer))];
  if (theme === 'lava') keys.push(LAVA_POOL);
  for (const key of keys) if (!textures.exists(key)) textures.addImage(key, images.get(key)!);
}

/** Enfeites dos três ambientes. */
export function createInfernoProps(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists(INFERNO_PROPS)) return;
  const sheet = textures.addImage(INFERNO_PROPS, images.get(INFERNO_PROPS)!)!;
  for (const [name, { w, h, at }] of Object.entries(atlas))
    at.forEach(([x, y], i) => sheet.add(`${name}-${i}`, 0, x!, y!, w, h));
}

export const infernoFrames = (name: InfernoProp): number => atlas[name].at.length;
