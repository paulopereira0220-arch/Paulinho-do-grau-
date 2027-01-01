import Phaser from 'phaser';
import { drawPortal, PORTAL_FRAME, PORTAL_FRAMES } from './portalArt';
import { PixelCanvas } from '../art/PixelCanvas';
import { BELL_FRAME, drawSacred, drawShrineBell, SACRED_FRAME, SACRED_FRAMES } from './sacredArt';
import { BLOOD_FRAME, bloodFrames } from '../effects/bloodArt';
import {
  DIGIT_FRAME,
  drawDigit,
  drawSlash,
  drawSpark,
  SLASH_FRAME,
  SLASH_STEPS,
  type SlashKind,
} from '../effects/effectArt';
import {
  drawFireball,
  drawGeyser,
  drawShockwave,
  GEYSER_FRAME,
  GEYSER_FRAMES,
  PROJECTILE_FRAME,
  PROJECTILE_FRAMES,
} from '../enemies/projectiles/projectileArt';
import { poseFrames } from '../enemies/spriteFrames';
import { DUMMY_FRAME, DUMMY_POSES, drawDummy, type DummyFrame } from '../enemies/training-dummy/dummyArtist';
import { HERO_FRAME, HERO_SHEET, heroFrame } from '../player/sprites/heroArt';
import { drawGiantTree, GIANT_FRAME, GIANTS, paintFar, paintFog, paintMiddle, paintSky } from './graveyardArt';
import { ENEMY_ART, enemySource, type EnemyArt } from '../enemies/sprites/enemyArt';
import { victimParts, VICTIMS } from '../enemies/sprites/victimParts';
import { demonParts } from '../enemies/sprites/demonParts';
import { drawPose, frameOf } from '../enemies/sprites/rig';
import { createFiendTextures, FIEND_ART, fiendParts } from '../enemies/fiend/fiendArt';
import {
  createWidowTextures,
  MELT_FRAMES,
  meltedHero,
  skeletonParts,
  WIDOW,
  widowParts,
} from '../enemies/widow/widowArt';
import { createShotTextures } from '../enemies/projectiles/shotArt';
import type { FiendKind } from '../data';
import { createSwordTextures } from '../weapons/swordArt';
import type { BodyPart } from '../effects/bodyPart';
import { heroArm, heroParts } from '../player/heroParts';
import { paintGloom, paintGlow, paintGroundShadow, paintOverhang } from './shadowArt';
import { BLOOD_STONE, paintHallColumns, paintHallFloor, paintHallWall } from './bloodHallArt';
import { CRYPT, FROST, paintCryptColumns, paintCryptWall } from './cryptArt';
import {
  drawFlame,
  drawProp,
  drawSpikes,
  drawWater,
  FLAME_FRAME,
  FLAME_FRAMES,
  PROP_FRAME,
  PROP_FRAMES,
} from './propArt';
import { createValeTextures } from './vale/valeArt';
import { createVomitTextures } from './vomit/vomitArt';
import type { RoomTheme } from './roomData';
import { CRYPT_STONE, FROST_STONE, GRAVEYARD_STONE, paintTiles } from './tileArt';
import {
  CROW_FRAME,
  CROW_POSES,
  drawBell,
  drawCrow,
  drawFront,
  drawGrass,
  drawLeaf,
  drawPuff,
  drawTree,
  drawWisp,
  FRONT_FRAME,
  FRONT_KINDS,
  FRONT_SWAYS,
  GRASS_FRAME,
  GRASS_KINDS,
  GRASS_LOOKS,
  type GrassTheme,
  GRASS_SWAYS,
  paintClouds,
  TREE_FRAME,
  TREE_KINDS,
  TREE_SWAYS,
  WISP_FRAME,
  WISP_FRAMES,
} from './scenery/livingArt';

// Arte provisória desenhada por código. Para usar um sprite final, basta carregar
// uma imagem com a mesma chave; o resto do jogo não muda.
export const TEXTURES = {
  player: 'player',
  dummy: 'training-dummy',
  projectile: 'projectile',
  slash: 'fx-slash',
  digits: 'fx-digits',
  spark: 'fx-spark',
  cryptWall: 'bg-crypt-wall',
  cryptColumns: 'bg-crypt-columns',
  frostWall: 'bg-frost-wall',
  frostColumns: 'bg-frost-columns',
  hallWall: 'bg-hall-wall',
  hallColumns: 'bg-hall-columns',
  hallFloor: 'hall-floor',
  demonParts: 'demon-parts',
  heroParts: 'hero-parts',
  heroArm: 'hero-arm',
  geyser: 'geyser',
  fiendShots: 'fiend-shots',
  props: 'props',
  portal: 'portal',
  sacred: 'sacred',
  shrineBell: 'shrine-bell',
  flame: 'fx-flame',
  spikes: 'spikes',
  water: 'water',
  sky: 'bg-sky',
  far: 'bg-far',
  middle: 'bg-middle',
  clouds: 'bg-clouds',
  tree: 'bg-tree',
  giant: 'bg-giant-tree',
  wisp: 'bg-wisp',
  bell: 'bg-bell',
  crow: 'crow',
  front: 'fg-front',
  leaf: 'fx-leaf',
  puff: 'fx-puff',
  fog: 'bg-fog',
  blood: 'fx-blood',
  groundShadow: 'ground-shadow',
  overhang: 'overhang-shadow',
  glow: 'fx-glow',
  gloom: 'gloom',
} as const;

/** Cada ambiente tem a sua pedra. */
export const grassTexture = (theme: GrassTheme): string => `grass-${theme}`;
export const tilesTexture = (theme: RoomTheme): string => `tiles-${theme}`;
/** O inimigo cortado em pedaços, para o agarrão. */
export const victimTexture = (id: string): string => `victim-${id}`;
export const enemyTexture = (id: string): string => `enemy-${id}`;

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

/** Monta uma folha de quadros com nome a partir de desenhos feitos por código. */
function addSheet(
  textures: Phaser.Textures.TextureManager,
  key: string,
  { width, height }: { width: number; height: number },
  frames: readonly { name: string; draw: () => PixelCanvas }[],
  columns = 16,
): void {
  columns = Math.min(columns, frames.length);
  addTexture(textures, key, width * columns, height * Math.ceil(frames.length / columns), (ctx, texture) => {
    frames.forEach(({ name, draw }, i) => {
      const x = (i % columns) * width;
      const y = Math.floor(i / columns) * height;
      draw().drawTo(ctx, x, y);
      texture.add(name, 0, x, y, width, height);
    });
  });
}

/** Partes de um corpo, cada uma em um quadro do tamanho do corpo inteiro. */
function addParts(textures: Phaser.Textures.TextureManager, key: string, parts: readonly BodyPart[]): void {
  addSheet(
    textures,
    key,
    parts[0]!.canvas,
    parts.map(({ name, canvas }) => ({ name, draw: () => canvas })),
  );
}

/** Quadros "tipo-balanço", como "2-5". */
const grid = (kinds: number, sways: number, draw: (kind: number, sway: number) => PixelCanvas) =>
  Array.from({ length: kinds * sways }, (_, i) => {
    const kind = Math.floor(i / sways);
    const sway = i % sways;
    return { name: `${kind}-${sway}`, draw: () => draw(kind, sway) };
  });

const strip = (count: number, draw: (frame: number) => PixelCanvas) =>
  Array.from({ length: count }, (_, i) => ({ name: `${i}`, draw: () => draw(i) }));

const crowFrames = () => CROW_POSES.map((pose) => ({ name: pose, draw: () => drawCrow(pose) }));

const frontFrames = () =>
  FRONT_KINDS.flatMap((kind) =>
    Array.from({ length: FRONT_SWAYS }, (_, sway) => ({ name: `${kind}-${sway}`, draw: () => drawFront(kind, sway) })),
  );

const dummyFrames = () =>
  ([...Object.keys(DUMMY_POSES), 'fallen'] as DummyFrame[]).map((name) => ({ name, draw: () => drawDummy(name) }));

const projectileFrames = () =>
  Array.from({ length: PROJECTILE_FRAMES }, (_, i) => [
    { name: `fireball-${i}`, draw: () => drawFireball(i) },
    { name: `shockwave-${i}`, draw: () => drawShockwave(i) },
  ]).flat();

const slashFrames = () =>
  (['attack1', 'attack2', 'attack3', 'airAttack', 'execute'] satisfies SlashKind[]).flatMap((kind) =>
    Array.from({ length: SLASH_STEPS }, (_, step) => ({ name: `${kind}-${step}`, draw: () => drawSlash(kind, step) })),
  );

const digitFrames = () =>
  Array.from({ length: 10 }, (_, digit) => ({ name: `${digit}`, draw: () => drawDigit(digit) }));

export function createPlaceholderTextures(textures: Phaser.Textures.TextureManager): void {
  createSwordTextures(textures);
  createFiendTextures(textures);
  createShotTextures(textures);
  createValeTextures(textures);
  createVomitTextures(textures);
  createWidowTextures(textures);
  for (const kind of Object.keys(FIEND_ART) as FiendKind[]) addParts(textures, victimTexture(kind), fiendParts(kind));
  addPixels(textures, tilesTexture('graveyard'), () => paintTiles(GRAVEYARD_STONE));
  addPixels(textures, tilesTexture('crypt'), () => paintTiles(CRYPT_STONE));
  addPixels(textures, tilesTexture('frost'), () => paintTiles(FROST_STONE));
  addPixels(textures, tilesTexture('blood'), () => paintTiles(BLOOD_STONE));
  addPixels(textures, TEXTURES.hallWall, paintHallWall);
  addPixels(textures, TEXTURES.hallColumns, paintHallColumns);
  addPixels(textures, TEXTURES.hallFloor, paintHallFloor);
  addPixels(textures, TEXTURES.cryptWall, () => paintCryptWall(CRYPT));
  addPixels(textures, TEXTURES.cryptColumns, () => paintCryptColumns(CRYPT));
  addPixels(textures, TEXTURES.frostWall, () => paintCryptWall(FROST));
  addPixels(textures, TEXTURES.frostColumns, () => paintCryptColumns(FROST));
  addSheet(
    textures,
    TEXTURES.props,
    PROP_FRAME,
    PROP_FRAMES.map((name) => ({ name, draw: () => drawProp(name) })),
  );
  addSheet(textures, TEXTURES.portal, PORTAL_FRAME, strip(PORTAL_FRAMES, drawPortal), 6);
  addSheet(
    textures,
    TEXTURES.sacred,
    SACRED_FRAME,
    SACRED_FRAMES.map((name) => ({ name, draw: () => drawSacred(name) })),
  );
  addSheet(textures, TEXTURES.shrineBell, BELL_FRAME, [
    { name: 'on', draw: () => drawShrineBell(true) },
    { name: 'off', draw: () => drawShrineBell(false) },
  ]);
  addSheet(textures, TEXTURES.flame, FLAME_FRAME, strip(FLAME_FRAMES, drawFlame));
  addPixels(textures, TEXTURES.spikes, drawSpikes);
  addPixels(textures, TEXTURES.water, drawWater);
  addPixels(textures, TEXTURES.sky, paintSky);
  addPixels(textures, TEXTURES.far, paintFar);
  addPixels(textures, TEXTURES.middle, paintMiddle);
  addPixels(textures, TEXTURES.clouds, paintClouds);
  addPixels(textures, TEXTURES.bell, drawBell);
  addPixels(textures, TEXTURES.leaf, drawLeaf);
  addPixels(textures, TEXTURES.puff, drawPuff);
  addSheet(textures, TEXTURES.tree, TREE_FRAME, grid(TREE_KINDS, TREE_SWAYS, drawTree), 6);
  addSheet(textures, TEXTURES.giant, GIANT_FRAME, strip(GIANTS, drawGiantTree));
  for (const theme of Object.keys(GRASS_LOOKS) as GrassTheme[])
    addSheet(
      textures,
      grassTexture(theme),
      GRASS_FRAME,
      grid(GRASS_KINDS, GRASS_SWAYS, (kind, sway) => drawGrass(theme, kind, sway)),
    );
  addSheet(textures, TEXTURES.wisp, WISP_FRAME, strip(WISP_FRAMES, drawWisp));
  addSheet(textures, TEXTURES.crow, CROW_FRAME, crowFrames());
  addSheet(textures, TEXTURES.front, FRONT_FRAME, frontFrames());
  addPixels(textures, TEXTURES.fog, paintFog);
  addSheet(textures, TEXTURES.player, HERO_FRAME, strip(HERO_SHEET.count, heroFrame), HERO_SHEET.columns);
  addSheet(textures, TEXTURES.dummy, DUMMY_FRAME, dummyFrames());
  addSheet(textures, TEXTURES.projectile, PROJECTILE_FRAME, projectileFrames());
  addSheet(textures, TEXTURES.slash, SLASH_FRAME, slashFrames());
  addSheet(textures, TEXTURES.digits, DIGIT_FRAME, digitFrames());
  addPixels(textures, TEXTURES.spark, drawSpark);
  for (const [id, { rig, poses }] of Object.entries<EnemyArt>(ENEMY_ART)) {
    addSheet(
      textures,
      enemyTexture(id),
      frameOf(rig),
      poseFrames(poses, (pose) => drawPose(enemySource(id), rig, pose)),
      8,
    );
  }
  addParts(textures, TEXTURES.demonParts, demonParts());
  addParts(textures, TEXTURES.heroParts, heroParts());
  addParts(textures, WIDOW.parts, widowParts());
  addParts(textures, WIDOW.skeleton, skeletonParts());
  addSheet(textures, WIDOW.melt, HERO_FRAME, strip(MELT_FRAMES, meltedHero), 7);
  addPixels(textures, TEXTURES.heroArm, heroArm);
  for (const id of VICTIMS) addParts(textures, victimTexture(id), victimParts(id));
  addSheet(textures, TEXTURES.geyser, GEYSER_FRAME, strip(GEYSER_FRAMES, drawGeyser));
  addSheet(textures, TEXTURES.blood, BLOOD_FRAME, bloodFrames());
  addTexture(textures, TEXTURES.groundShadow, 40, 7, paintGroundShadow);
  addTexture(textures, TEXTURES.overhang, 16, 56, paintOverhang);
  addTexture(textures, TEXTURES.glow, 64, 64, paintGlow);
  addTexture(textures, TEXTURES.gloom, 256, 144, (ctx, texture) => {
    paintGloom(ctx, texture);
    texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  });
}
