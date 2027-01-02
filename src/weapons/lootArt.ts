import Phaser from 'phaser';
import { ARTIFACT_IDS, BOW_IDS, RING_IDS, type ArtifactId, type BowId } from '../data';
import arrowsSheet from './images/arrows.webp';
import bowsSheet from './images/bows.webp';
import relicsSheet from './images/relics.webp';
import ringsSheet from './images/rings.webp';

/** Seis quadros por desenho, em todas as folhas. */
export const LOOT_FRAMES = 6;
const FPS = 8;
/** Arco em pé, com as pontas da corda em `tip` e a mão em `grip`. */
export const BOW_FRAME = { width: 80, height: 120, grip: { x: 52, y: 60 }, tip: { x: 15, y: 6 } } as const;
/** Flecha deitada, com a ponta para a direita. */
export const ARROW_FRAME = { width: 56, height: 18, tail: 12, head: 54 } as const;
const RELIC_SIZE = 64;
const RING_SIZE = 64;
export const LOOT_TEXTURES = { bows: 'bows', arrows: 'arrows', rings: 'rings' } as const;
/** A poção fica na última linha da folha dos artefatos. */
export type RelicName = ArtifactId | 'potion';
const RELIC_ROWS: readonly RelicName[] = [...ARTIFACT_IDS, 'potion'];

type Sheet = 'bows' | 'arrows' | 'relics' | 'rings';
const images = new Map<Sheet, HTMLImageElement>();

export async function loadLootArt(): Promise<void> {
  const sheets = { bows: bowsSheet, arrows: arrowsSheet, relics: relicsSheet, rings: ringsSheet };
  await Promise.all(
    Object.entries(sheets).map(async ([name, url]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      images.set(name as Sheet, image);
    }),
  );
}

export const lootFrame = (time: number, offset = 0): number => Math.floor(time * FPS + offset) % LOOT_FRAMES;

/** Folhas de arcos, flechas e anéis, com os quadros pelo nome. */
export function createLootTextures(textures: Phaser.Textures.TextureManager): void {
  const add = (key: 'bows' | 'arrows' | 'rings', names: readonly string[], w: number, h: number, count: number) => {
    if (textures.exists(key)) return null;
    const texture = textures.addImage(key, images.get(key)!)!;
    names.forEach((name, row) => {
      for (let i = 0; i < count; i++) texture.add(`${name}-${i}`, 0, i * w, row * h, w, h);
    });
    return texture;
  };
  add('bows', BOW_IDS, BOW_FRAME.width, BOW_FRAME.height, LOOT_FRAMES);
  add('arrows', BOW_IDS, ARROW_FRAME.width, ARROW_FRAME.height, LOOT_FRAMES);
  if (textures.exists('rings')) return;
  const rings = textures.addImage('rings', images.get('rings')!)!;
  RING_IDS.forEach((id, i) => rings.add(id, 0, i * RING_SIZE, 0, RING_SIZE, RING_SIZE));
  // O anel é uma pintura lisa, e não pixels.
  rings.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

/** Desenha na interface. */
function paint(canvas: HTMLCanvasElement, sheet: Sheet, row: number, frame: number, w: number, h: number): void {
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, w, h);
  context.drawImage(images.get(sheet)!, frame * w, row * h, w, h, 0, 0, w, h);
}

export function paintBow(canvas: HTMLCanvasElement, id: BowId, frame: number): void {
  paint(canvas, 'bows', BOW_IDS.indexOf(id), frame, BOW_FRAME.width, BOW_FRAME.height);
}

export function paintArrow(canvas: HTMLCanvasElement, id: BowId, frame: number): void {
  paint(canvas, 'arrows', BOW_IDS.indexOf(id), frame, ARROW_FRAME.width, ARROW_FRAME.height);
}

export function paintRelic(canvas: HTMLCanvasElement, name: RelicName, frame: number): void {
  paint(canvas, 'relics', RELIC_ROWS.indexOf(name), frame, RELIC_SIZE, RELIC_SIZE);
}
