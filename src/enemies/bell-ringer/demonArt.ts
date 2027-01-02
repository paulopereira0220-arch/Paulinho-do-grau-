import type Phaser from 'phaser';
import type { PixelCanvas } from '../../art/PixelCanvas';
import { loadPixels } from '../../core/loadPixels';
import { addGifFrames, gifFrame, type GifSheet } from '../sprites/gifSheet';
import atlas from './images/demon.json';
import url from './images/demon.webp';

// O Demônio de Chifres são os GIFs do dono (references/chefe-fase1-*.gif), pixel por pixel, virados para a direita.
// Não repintar nem redesenhar. Nos quadros do salto, a subida saiu do desenho: quem levanta o corpo é a física.

export const DEMON: GifSheet = atlas;
export const DEMON_TEXTURE = 'demon';
export const DEMON_FRAME = gifFrame(DEMON);
/** Cada pixel do desenho vale isto na tela. Use múltiplos de 0,5. */
export const DEMON_SCALE = 2;
const SHEET = { width: 1024, height: 467 } as const;

let image: HTMLImageElement;
let pixels: PixelCanvas;

export async function loadDemonArt(): Promise<void> {
  image = new Image();
  image.src = url;
  [pixels] = await Promise.all([loadPixels(url, SHEET.width, SHEET.height), image.decode()]);
}

export function createDemonTexture(textures: Phaser.Textures.TextureManager): void {
  addGifFrames(textures.addImage(DEMON_TEXTURE, image)!, DEMON, DEMON_FRAME);
}

/** O recorte do demônio parado: lugar na folha e distância até os pés. */
export const demonIdle = (): {
  x: number;
  y: number;
  width: number;
  height: number;
  feet: { x: number; y: number };
} => {
  const [x, y, width, height, left, top] = DEMON.cells[DEMON.anims.idle![0]!]!;
  return { x: x!, y: y!, width: width!, height: height!, feet: { x: -left!, y: -top! } };
};
export const demonPixels = (): PixelCanvas => pixels;
