import type Phaser from 'phaser';
import { PixelCanvas } from '../art/PixelCanvas';
import { loadPixels } from '../core/loadPixels';
import { SWORD_IDS, type SwordConfig, type SwordId } from '../data';
import coinSpin from '../effects/coin-spin.png?inline';
import grips from '../player/sprites/bladeGrip.json';
import bladeMask from '../player/sprites/blade-mask.png?inline';
import { HERO_FRAME, HERO_SHEET, heroPixels } from '../player/sprites/heroArt';
import livingAtlas from '../world/scenery/livingAtlas.json';
import livingSheet from '../world/scenery/images/living.webp';
import specialsSheet from './images/specials.webp';
import swordsSheet from './images/swords.webp';
import specialsAtlas from './specialsAtlas.json';

/** Cada espada tem seis quadros deitados, com a ponta para a direita. `guard` é o ponto que fica na mão. */
export const SWORD_FRAME = { width: 176, height: 88, guard: 46, count: 6, fps: 9 } as const;
export const SHOP_TEXTURES = { swords: 'swords', specials: 'specials', living: 'living', coin: 'coin' } as const;
export const COIN_FRAMES = 8;
const COIN_SIZE = 16;

/** Onde a espada do desenho original está em cada quadro do Paulinho. */
export interface Grip {
  guard: { x: number; y: number };
  angle: number;
  /** Tamanho do desenho novo para ocupar o mesmo lugar. */
  scale: number;
  layer: 'over' | 'behind' | 'front';
}
const LAYERS = ['over', 'behind', 'front'] as const;
export const GRIPS: readonly Grip[] = (grips as [number, number, number, number, number][]).map(
  ([x, y, tipX, tipY, layer]) => ({
    guard: { x, y },
    angle: Math.atan2(tipY - y, tipX - x),
    // Espada apontada para a tela parece curta; a raiz evita que a nova encolha demais.
    scale: 0.49 * Math.sqrt(Math.max(Math.hypot(tipX - x, tipY - y), 42) / 58),
    layer: LAYERS[layer]!,
  }),
);

/** No molde: 100 = pedaço da espada antiga, que sai; 200 = rastro do golpe, que muda de cor. */
const REMOVE = 100;
const TRAIL = 200;
/** Por trás da espada tirada da frente do corpo fica o escuro da armadura. */
const DARK_CLOTH = { r: 18, g: 16, b: 24 } as const;

type Sheet = 'swords' | 'specials' | 'living' | 'coin';
const images = new Map<Sheet, HTMLImageElement>();
let mask: PixelCanvas;

export async function loadSwordArt(): Promise<void> {
  const load = async (name: Sheet, url: string) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(name, image);
  };
  const width = HERO_FRAME.width * HERO_SHEET.columns;
  const height = HERO_FRAME.height * Math.ceil(HERO_SHEET.count / HERO_SHEET.columns);
  await Promise.all([
    load('swords', swordsSheet),
    load('specials', specialsSheet),
    load('living', livingSheet),
    load('coin', coinSpin),
    loadPixels(bladeMask, width, height).then((pixels) => (mask = pixels)),
  ]);
}

/** Desenha uma espada em uma tela da interface. */
export function paintSword(canvas: HTMLCanvasElement, id: SwordId, frame: number): void {
  const { width, height, count } = SWORD_FRAME;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, width, height);
  const top = SWORD_IDS.indexOf(id) * height;
  context.drawImage(images.get('swords')!, (frame % count) * width, top, width, height, 0, 0, width, height);
}

/** Um desenho do golpe especial, no tamanho dele. */
export function paintSpecial(canvas: HTMLCanvasElement, name: string): void {
  const { w, h, at } = (specialsAtlas as Atlas)[name]!;
  const [x, y] = at[at.length > 3 ? 2 : 0] as [number, number];
  Object.assign(canvas, { width: w, height: h });
  canvas.getContext('2d')!.drawImage(images.get('specials')!, x, y, w, h, 0, 0, w, h);
}

type Atlas = Record<string, { w: number; h: number; at: number[][] }>;

/** Folhas de espadas, golpes, enfeites e moeda, com os quadros pelo nome. */
export function createSwordTextures(textures: Phaser.Textures.TextureManager): void {
  const add = (key: string, sheet: Sheet, frames: { name: string; x: number; y: number; w: number; h: number }[]) => {
    if (textures.exists(key)) return;
    const texture = textures.addImage(key, images.get(sheet)!)!;
    for (const { name, x, y, w, h } of frames) texture.add(name, 0, x, y, w, h);
  };
  const { width: w, height: h, count } = SWORD_FRAME;
  add(
    SHOP_TEXTURES.swords,
    'swords',
    SWORD_IDS.flatMap((id, row) =>
      Array.from({ length: count }, (_, i) => ({ name: `${id}-${i}`, x: i * w, y: row * h, w, h })),
    ),
  );
  const unpack = (atlas: Atlas) =>
    Object.entries(atlas).flatMap(([name, { w, h, at }]) =>
      at.map(([x, y], i) => ({ name: `${name}-${i}`, x: x!, y: y!, w, h })),
    );
  add(SHOP_TEXTURES.specials, 'specials', unpack(specialsAtlas));
  add(SHOP_TEXTURES.living, 'living', unpack(livingAtlas));
  add(
    SHOP_TEXTURES.coin,
    'coin',
    Array.from({ length: COIN_FRAMES }, (_, i) => ({
      name: `${i}`,
      x: i * COIN_SIZE,
      y: 0,
      w: COIN_SIZE,
      h: COIN_SIZE,
    })),
  );
}

const channels = (hex: string) => {
  const value = parseInt(hex.slice(1), 16);
  return { r: value >> 16, g: (value >> 8) & 255, b: value & 255 };
};

/**
 * O Paulinho sem a espada antiga e com o rastro na cor da nova. O desenho do dono (hero.png) não muda:
 * isto é uma cópia feita na hora. A espada nova é desenhada à parte, no lugar certo da mão.
 */
export function createBareHero(textures: Phaser.Textures.TextureManager, { id, colors }: SwordConfig): string {
  const key = `hero-${id}`;
  if (textures.exists(key)) return key;
  const source = heroPixels();
  const copy = new PixelCanvas(source.width, source.height);
  copy.data.set(source.data);
  const bytes = new Uint8ClampedArray(copy.data.buffer);
  const molds = new Uint8ClampedArray(mask.data.buffer);
  const [dark, main, light] = [channels(colors.dark), channels(colors.main), channels(colors.light)];
  for (let i = 0; i < bytes.length; i += 4) {
    const mold = molds[i]!;
    if (mold === TRAIL) {
      const shine = Math.min(1, Math.max(0, ((bytes[i]! + bytes[i + 1]! + bytes[i + 2]!) / 3 - 120) / 120));
      const [from, to, t] = shine < 0.55 ? [dark, main, shine / 0.55] : [main, light, (shine - 0.55) / 0.45];
      bytes[i] = from.r + (to.r - from.r) * t;
      bytes[i + 1] = from.g + (to.g - from.g) * t;
      bytes[i + 2] = from.b + (to.b - from.b) * t;
    } else if (mold === REMOVE) {
      const pixel = i / 4;
      const column = Math.floor((pixel % copy.width) / HERO_FRAME.width);
      const row = Math.floor(Math.floor(pixel / copy.width) / HERO_FRAME.height);
      const inFront = GRIPS[row * HERO_SHEET.columns + column]?.layer === 'front';
      if (!inFront) bytes[i + 3] = 0;
      else [bytes[i], bytes[i + 1], bytes[i + 2]] = [DARK_CLOTH.r, DARK_CLOTH.g, DARK_CLOTH.b];
    }
  }
  const texture = textures.createCanvas(key, copy.width, copy.height)!;
  copy.drawTo(texture.context, 0, 0);
  texture.refresh();
  for (let i = 0; i < HERO_SHEET.count; i++) {
    const x = (i % HERO_SHEET.columns) * HERO_FRAME.width;
    const y = Math.floor(i / HERO_SHEET.columns) * HERO_FRAME.height;
    texture.add(`${i}`, 0, x, y, HERO_FRAME.width, HERO_FRAME.height);
  }
  return key;
}
