import type Phaser from 'phaser';
import { PixelCanvas } from '../art/PixelCanvas';
import {
  DIGIT_FRAME,
  drawDigit,
  drawSlash,
  drawSpark,
  SLASH_FRAME,
  SLASH_STEPS,
  type SlashKind,
} from '../effects/effectArt';
import { DUMMY_FRAME, DUMMY_POSES, drawDummy, type DummyFrame } from '../enemies/training-dummy/dummyArtist';
import { drawHero, HERO_FRAME } from '../player/heroArtist';
import { HERO_POSES, type HeroAnimation } from '../player/heroPoses';
import { paintFar, paintFog, paintMiddle, paintNear, paintSky } from './graveyardArt';
import { TILE_SIZE } from './roomData';

// Arte provisória desenhada por código. Para usar um sprite final, basta carregar
// uma imagem com a mesma chave; o resto do jogo não muda.
export const TEXTURES = {
  player: 'player',
  dummy: 'training-dummy',
  slash: 'fx-slash',
  digits: 'fx-digits',
  spark: 'fx-spark',
  tiles: 'tiles',
  grass: 'grass',
  wall: 'wall',
  sky: 'bg-sky',
  far: 'bg-far',
  middle: 'bg-middle',
  near: 'bg-near',
  fog: 'bg-fog',
  vignette: 'vignette',
} as const;

/** Posição de cada desenho na imagem de tiles. */
export const TILE_FRAMES = { ground: 0, wall: 1 } as const;
export const GRASS_VARIANTS = 6;

/** Nome do quadro na folha do jogador. Exemplo: "run-3". */
export const playerFrame = (animation: HeroAnimation, index: number): string => `${animation}-${index}`;

const STONE = {
  wall: '#15262b',
  mark: '#20383d',
  light: '#2b474b',
  slab: '#4b6d6b',
  slabShade: '#35524f',
  edge: '#9dbcae',
  grass: '#7c6638',
  grassLight: '#b3954f',
};

function addTexture(
  textures: Phaser.Textures.TextureManager,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, texture: Phaser.Textures.CanvasTexture) => void,
): void {
  if (textures.exists(key)) return; // Já criada, ou um sprite final carregado antes com a mesma chave.
  const texture = textures.createCanvas(key, width, height);
  if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
  draw(texture.context, texture);
  texture.refresh();
}

function addPixels(textures: Phaser.Textures.TextureManager, key: string, paint: () => PixelCanvas): void {
  if (textures.exists(key)) return;
  const canvas = paint();
  addTexture(textures, key, canvas.width, canvas.height, (ctx) => canvas.drawTo(ctx, 0, 0));
}

function paintWall(canvas: PixelCanvas, x: number): void {
  canvas.rect(x, 0, TILE_SIZE, TILE_SIZE, STONE.wall);
  for (const y of [7, 15]) canvas.rect(x, y, TILE_SIZE, 1, STONE.mark);
  canvas.rect(x + 5, 0, 1, 7, STONE.mark);
  canvas.rect(x + 12, 8, 1, 7, STONE.mark);
  canvas.rect(x + 7, 1, 3, 1, STONE.light);
  canvas.rect(x + 1, 9, 2, 1, STONE.light);
}

function paintTiles(): PixelCanvas {
  const canvas = new PixelCanvas(TILE_SIZE * 2, TILE_SIZE);
  paintWall(canvas, 0);
  canvas.rect(0, 0, TILE_SIZE, 5, STONE.slab);
  canvas.rect(0, 5, TILE_SIZE, 1, STONE.slabShade);
  canvas.rect(0, 0, TILE_SIZE, 1, STONE.edge);
  canvas.rect(9, 1, 1, 4, STONE.slabShade);
  paintWall(canvas, TILE_SIZE);
  return canvas;
}

/** Tufos de capim para colocar sobre o chão. */
function paintGrass(): PixelCanvas {
  const canvas = new PixelCanvas(TILE_SIZE * GRASS_VARIANTS, TILE_SIZE);
  for (let variant = 0; variant < GRASS_VARIANTS; variant++) {
    for (let i = 0; i < 3 + variant; i++) {
      const x = variant * TILE_SIZE + 2 + ((i * 5 + variant * 3) % 12);
      const height = 2 + ((i * 7 + variant * 2) % 5);
      const lean = ((i + variant) % 3) - 1;
      canvas.stroke([x, 15], [x + lean, 15 - height], 1, 1, i % 2 ? STONE.grassLight : STONE.grass);
    }
  }
  return canvas;
}

/** Monta uma folha de quadros com nome a partir de desenhos feitos por código. */
function addSheet(
  textures: Phaser.Textures.TextureManager,
  key: string,
  { width, height }: { width: number; height: number },
  frames: readonly { name: string; draw: () => PixelCanvas }[],
): void {
  const columns = 8;
  addTexture(textures, key, width * columns, height * Math.ceil(frames.length / columns), (ctx, texture) => {
    frames.forEach(({ name, draw }, i) => {
      const x = (i % columns) * width;
      const y = Math.floor(i / columns) * height;
      draw().drawTo(ctx, x, y);
      texture.add(name, 0, x, y, width, height);
    });
  });
}

const playerFrames = () =>
  Object.entries(HERO_POSES).flatMap(([name, poses]) =>
    poses.map((pose, index) => ({ name: playerFrame(name as HeroAnimation, index), draw: () => drawHero(pose) })),
  );

const dummyFrames = () =>
  ([...Object.keys(DUMMY_POSES), 'fallen'] as DummyFrame[]).map((name) => ({ name, draw: () => drawDummy(name) }));

const slashFrames = () =>
  (['attack1', 'attack2', 'attack3', 'airAttack', 'execute'] satisfies SlashKind[]).flatMap((kind) =>
    Array.from({ length: SLASH_STEPS }, (_, step) => ({ name: `${kind}-${step}`, draw: () => drawSlash(kind, step) })),
  );

const digitFrames = () =>
  Array.from({ length: 10 }, (_, digit) => ({ name: `${digit}`, draw: () => drawDigit(digit) }));

export function createPlaceholderTextures(textures: Phaser.Textures.TextureManager): void {
  addPixels(textures, TEXTURES.wall, () => {
    const canvas = new PixelCanvas(TILE_SIZE, TILE_SIZE);
    paintWall(canvas, 0);
    return canvas;
  });
  addPixels(textures, TEXTURES.tiles, paintTiles);
  addPixels(textures, TEXTURES.grass, paintGrass);
  addPixels(textures, TEXTURES.sky, paintSky);
  addPixels(textures, TEXTURES.far, paintFar);
  addPixels(textures, TEXTURES.middle, paintMiddle);
  addPixels(textures, TEXTURES.near, paintNear);
  addPixels(textures, TEXTURES.fog, paintFog);
  addSheet(textures, TEXTURES.player, HERO_FRAME, playerFrames());
  addSheet(textures, TEXTURES.dummy, DUMMY_FRAME, dummyFrames());
  addSheet(textures, TEXTURES.slash, SLASH_FRAME, slashFrames());
  addSheet(textures, TEXTURES.digits, DIGIT_FRAME, digitFrames());
  addPixels(textures, TEXTURES.spark, drawSpark);
  // Cantos escuros, para o olhar ir para o centro.
  addTexture(textures, TEXTURES.vignette, 200, 90, (ctx) => {
    const glow = ctx.createRadialGradient(100, 45, 30, 100, 45, 112);
    glow.addColorStop(0, '#08141800');
    glow.addColorStop(1, '#081418c0');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 200, 90);
  });
}
