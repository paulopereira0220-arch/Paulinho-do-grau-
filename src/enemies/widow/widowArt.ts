import type Phaser from 'phaser';
import { PixelCanvas } from '../../art/PixelCanvas';
import { grain } from '../../art/noise';
import { loadPixels } from '../../core/loadPixels';
import { bodyPart, type BodyPart } from '../../effects/bodyPart';
import { heroFrame } from '../../player/sprites/heroArt';
import { addGifFrames, gifFrame, type GifSheet } from '../sprites/gifSheet';
import { WIDOW_SCALE } from './Widow';
import acid from './images/acid.webp';
import fx from './images/fx.webp';
import gold from './images/gold.webp';
import skeleton from './images/skeleton.webp';
import sheet from './images/widow.png';
import atlas from './images/moves.json';
import movesSheet from './images/moves.webp';

// A chefe são os GIFs do dono (references/chefe-vale*.gif), copiados pixel por pixel. Não retocar nem repintar.
// `widow.png` é ela parada, em 8 quadros: as garras, o cabelo e o salto só inclinam o desenho inteiro.
// `moves.webp` tem os golpes que o dono animou (jato, espinhos, grito, mergulho) e a morte.

export const WIDOW_ART = {
  width: 173,
  height: 129,
  frames: 8,
  /** Coluna que fica em cima do ponto dela no chão. */
  centerX: 88,
  scale: WIDOW_SCALE,
} as const;
/** Inclinações prontas, em pixels do desenho, no alto do corpo. Os pés nunca saem do lugar. */
export const LEANS = [-12, -8, -4, 0, 4, 8, 12, 16] as const;
/** Daqui para baixo nada se inclina. */
const HIP = 92;
const PAD = 18;

export const WIDOW = {
  body: 'widow',
  moves: 'widow-moves',
  fx: 'widow-fx',
  acid: 'widow-acid',
  gold: 'widow-gold',
  skeleton: 'hero-skeleton',
  melt: 'hero-melt',
} as const;
export const WIDOW_ORIGIN = { x: (WIDOW_ART.centerX + PAD) / (WIDOW_ART.width + PAD * 2), y: 1 } as const;
export const WIDOW_MOVES: GifSheet = atlas;
export const MOVES_FRAME = gifFrame(WIDOW_MOVES);
/** Os efeitos foram pintados em volta dela, neste quadro. */
const FX_FRAME = { width: 273, height: 165, left: 50, top: 30, columns: 6 } as const;
export const FX_ORIGIN = {
  x: (WIDOW_ART.centerX + FX_FRAME.left) / FX_FRAME.width,
  y: (WIDOW_ART.height + FX_FRAME.top) / FX_FRAME.height,
} as const;
/** Nome do efeito -> [primeiro quadro, quantos]. */
export const WIDOW_FX = {
  lash: [0, 4],
  claw: [8, 3],
  coilBack: [11, 4],
  coilFront: [15, 4],
  pour: [19, 4],
  shriek: [23, 3],
} as const;
export type WidowFx = keyof typeof WIDOW_FX;

const PUDDLE = { width: 72, height: 20 } as const;
const DROP = { width: 16, height: 24 } as const;
const COLUMN = { width: 48, height: 96, frames: 6 } as const;

const images = new Map<string, HTMLImageElement>();
let bones: PixelCanvas;
const BONES = ['farArm', 'farLeg', 'nearLeg', 'pelvis', 'ribs', 'nearArm', 'skull'] as const;
export type Bone = (typeof BONES)[number];

export async function loadWidowArt(): Promise<void> {
  const load = async (key: string, url: string) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(key, image);
  };
  const { width, height } = heroSize;
  [bones] = await Promise.all([
    loadPixels(skeleton, width * BONES.length, height),
    load(WIDOW.body, sheet),
    load(WIDOW.moves, movesSheet),
    load(WIDOW.fx, fx),
    load(WIDOW.acid, acid),
    load(WIDOW.gold, gold),
  ]);
}
const heroSize = { width: 159, height: 105 } as const;

/** Quanto uma linha do desenho anda para a frente. */
export const leanAt = (lean: number, y: number): number => Math.round(lean * Math.max(0, 1 - y / HIP));

/** Quadro do GIF com a inclinação pronta mais próxima. */
export function widowFrame(frame: number, lean: number): string {
  const step = LEANS.reduce((best, each) => (Math.abs(each - lean) < Math.abs(best - lean) ? each : best));
  return `${frame % WIDOW_ART.frames}:${step}`;
}

export function createWidowTextures(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists(WIDOW.body)) return;
  const { width, height, frames } = WIDOW_ART;
  const wide = width + PAD * 2;
  const source = images.get(WIDOW.body)!;
  const body = textures.createCanvas(WIDOW.body, wide * frames, height * LEANS.length)!;
  LEANS.forEach((lean, row) => {
    for (let frame = 0; frame < frames; frame++) {
      for (let y = 0; y < height; y++) {
        const x = frame * wide + PAD + leanAt(lean, y);
        body.context.drawImage(source, frame * width, y, width, 1, x, row * height + y, width, 1);
      }
      body.add(`${frame}:${lean}`, 0, frame * wide, row * height, wide, height);
    }
  });
  body.refresh();

  addGifFrames(textures.addImage(WIDOW.moves, images.get(WIDOW.moves)!)!, WIDOW_MOVES, MOVES_FRAME);

  const effects = textures.addImage(WIDOW.fx, images.get(WIDOW.fx)!)!;
  for (const [name, [start, count]] of Object.entries(WIDOW_FX))
    for (let i = 0; i < count; i++) {
      const at = start + i;
      const [column, row] = [at % FX_FRAME.columns, Math.floor(at / FX_FRAME.columns)];
      effects.add(`${name}-${i}`, 0, column * FX_FRAME.width, row * FX_FRAME.height, FX_FRAME.width, FX_FRAME.height);
    }
  const puddles = textures.addImage(WIDOW.acid, images.get(WIDOW.acid)!)!;
  for (let i = 0; i < 4; i++) {
    puddles.add(`puddle-${i}`, 0, i * PUDDLE.width, 0, PUDDLE.width, PUDDLE.height);
    puddles.add(`drop-${i}`, 0, i * DROP.width, PUDDLE.height, DROP.width, DROP.height);
  }
  const columns = textures.addImage(WIDOW.gold, images.get(WIDOW.gold)!)!;
  for (let i = 0; i < COLUMN.frames; i++)
    columns.add(`geyser-${i}`, 0, i * COLUMN.width, 0, COLUMN.width, COLUMN.height);
}

let frame: BodyPart[] | null = null;
/** O esqueleto do Paulinho, na mesma posição do quadro parado dele. */
export const skeletonParts = (): BodyPart[] =>
  (frame ??= BONES.map((name, i) => {
    const { width, height } = heroSize;
    const bone = new PixelCanvas(width, height);
    for (let y = 0; y < height; y++) {
      const from = y * bones.width + i * width;
      bone.data.set(bones.data.subarray(from, from + width), y * width);
    }
    return bodyPart(name, bone);
  }));

/** Cores do que está virando líquido, no formato ABGR: sangue, carne e ácido. */
const MOLTEN = [0xff12107a, 0xff2422c0, 0xff4a5ad8, 0xff1c9a78, 0xff28e0b4] as const;
export const MELT_FRAMES = 14;

/** O Paulinho derretendo, da cabeça para os pés. O desenho original só é lido; aqui nasce uma cópia que some aos poucos. */
export function meltedHero(step: number): PixelCanvas {
  const source = heroFrame(0);
  const { width, height } = source;
  const canvas = new PixelCanvas(width, height);
  const flow = (step / (MELT_FRAMES - 1)) * 1.3;
  source.data.forEach((value, i) => {
    if (!value) return;
    const [x, y] = [i % width, Math.floor(i / width)];
    // A espada cai antes; ela não derrete.
    if (x >= 80 && y >= 56) return;
    const holds = ((y - 34) / 58) * 0.55 + grain(x >> 1, y >> 1, 9) * 0.3 + grain(x >> 2, 1, 4) * 0.15;
    const soft = flow - holds;
    if (soft > 0.2) return;
    if (soft <= 0) canvas.data[i] = value;
    else {
      // Escorre para baixo enquanto muda de cor.
      const down = y + Math.round(soft * 50 * grain(x >> 1, 7, 3));
      if (down < height) canvas.data[down * width + x] = MOLTEN[Math.floor(grain(x, y, step) * MOLTEN.length)]!;
    }
  });
  return canvas;
}
