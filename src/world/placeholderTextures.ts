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
import { ENEMY_ART, enemySource, type EnemyArt, type EnemyArtId } from '../enemies/sprites/enemyArt';
import { victimParts, VICTIMS } from '../enemies/sprites/victimParts';
import { createDemonTexture } from '../enemies/bell-ringer/demonArt';
import { demonParts } from '../enemies/bell-ringer/demonParts';
import { drawPose, frameOf } from '../enemies/sprites/rig';
import { BEELZEBUB, createBeelzebubTexture, EATEN_FRAMES, eatenHero } from '../enemies/beelzebub/beelzebubArt';
import { createFiendTexture, FIEND_ART, fiendParts } from '../enemies/fiend/fiendArt';
import { createWidowTextures, MELT_FRAMES, meltedHero, skeletonParts, WIDOW } from '../enemies/widow/widowArt';
import { createShotTextures } from '../enemies/projectiles/shotArt';
import type { FiendKind } from '../data';
import { createLootTextures } from '../weapons/lootArt';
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
import { createValeProps, createValeTextures } from './vale/valeArt';
import { createVomitProps, createVomitTextures } from './vomit/vomitArt';
import { createInfernoProps, createInfernoTextures } from './inferno/infernoArt';
import type { Cast } from './cast';
import { isInfernoTheme, isValeTheme, isVomitTheme, type EnemyKind, type RoomTheme } from './roomData';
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

/** O que serve em qualquer mundo: o Paulinho, as espadas, os efeitos e os objetos das salas. */
function createCommonTextures(textures: Phaser.Textures.TextureManager): void {
  createSwordTextures(textures);
  createLootTextures(textures);
  createValeProps(textures);
  createShotTextures(textures);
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
  addPixels(textures, TEXTURES.leaf, drawLeaf);
  addPixels(textures, TEXTURES.puff, drawPuff);
  addSheet(textures, TEXTURES.crow, CROW_FRAME, crowFrames());
  addSheet(textures, TEXTURES.front, FRONT_FRAME, frontFrames());
  addPixels(textures, TEXTURES.fog, paintFog);
  addSheet(textures, TEXTURES.player, HERO_FRAME, strip(HERO_SHEET.count, heroFrame), HERO_SHEET.columns);
  addSheet(textures, TEXTURES.dummy, DUMMY_FRAME, dummyFrames());
  addSheet(textures, TEXTURES.projectile, PROJECTILE_FRAME, projectileFrames());
  addSheet(textures, TEXTURES.slash, SLASH_FRAME, slashFrames());
  addSheet(textures, TEXTURES.digits, DIGIT_FRAME, digitFrames());
  addPixels(textures, TEXTURES.spark, drawSpark);
  addParts(textures, TEXTURES.heroParts, heroParts());
  addPixels(textures, TEXTURES.heroArm, heroArm);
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

type Textures = Phaser.Textures.TextureManager;

/** Cenário de cada ambiente. */
function createThemeTextures(textures: Textures, theme: RoomTheme): void {
  if (theme in GRASS_LOOKS)
    addSheet(
      textures,
      grassTexture(theme as GrassTheme),
      GRASS_FRAME,
      grid(GRASS_KINDS, GRASS_SWAYS, (kind, sway) => drawGrass(theme as GrassTheme, kind, sway)),
    );
  if (isValeTheme(theme)) return createValeTextures(textures, theme);
  if (isVomitTheme(theme)) return createVomitTextures(textures, theme);
  if (isInfernoTheme(theme)) return createInfernoTextures(textures, theme);
  switch (theme) {
    case 'graveyard':
      addPixels(textures, tilesTexture('graveyard'), () => paintTiles(GRAVEYARD_STONE));
      addPixels(textures, TEXTURES.sky, paintSky);
      addPixels(textures, TEXTURES.far, paintFar);
      addPixels(textures, TEXTURES.middle, paintMiddle);
      addPixels(textures, TEXTURES.clouds, paintClouds);
      addPixels(textures, TEXTURES.bell, drawBell);
      addSheet(textures, TEXTURES.tree, TREE_FRAME, grid(TREE_KINDS, TREE_SWAYS, drawTree), 6);
      addSheet(textures, TEXTURES.giant, GIANT_FRAME, strip(GIANTS, drawGiantTree));
      addSheet(textures, TEXTURES.wisp, WISP_FRAME, strip(WISP_FRAMES, drawWisp));
      break;
    case 'crypt':
      addPixels(textures, tilesTexture('crypt'), () => paintTiles(CRYPT_STONE));
      addPixels(textures, TEXTURES.cryptWall, () => paintCryptWall(CRYPT));
      addPixels(textures, TEXTURES.cryptColumns, () => paintCryptColumns(CRYPT));
      break;
    case 'frost':
      addPixels(textures, tilesTexture('frost'), () => paintTiles(FROST_STONE));
      addPixels(textures, TEXTURES.frostWall, () => paintCryptWall(FROST));
      addPixels(textures, TEXTURES.frostColumns, () => paintCryptColumns(FROST));
      break;
    case 'blood':
      addPixels(textures, tilesTexture('blood'), () => paintTiles(BLOOD_STONE));
      addPixels(textures, TEXTURES.hallWall, paintHallWall);
      addPixels(textures, TEXTURES.hallColumns, paintHallColumns);
      addPixels(textures, TEXTURES.hallFloor, paintHallFloor);
  }
}

/** Inimigos desenhados pelo dono que se mexem por partes inteiras (sprites/rig.ts). */
function createRigTextures(textures: Textures, id: EnemyArtId): void {
  const { rig, poses } = ENEMY_ART[id] as EnemyArt;
  addSheet(
    textures,
    enemyTexture(id),
    frameOf(rig),
    poseFrames(poses, (pose) => drawPose(enemySource(id), rig, pose)),
    8,
  );
  if ((VICTIMS as readonly string[]).includes(id)) addParts(textures, victimTexture(id), victimParts(id));
}

const RIGS: Partial<Record<EnemyKind, readonly EnemyArtId[]>> = {
  imp: ['flailBrute', 'clubBrute'],
  impFlying: ['heretic'],
  shieldBearer: ['brownPikeman', 'blackPikeman'],
};

function createEnemyTextures(textures: Textures, kind: EnemyKind): void {
  for (const id of RIGS[kind] ?? []) createRigTextures(textures, id);
  if (kind === 'bellRinger') {
    createDemonTexture(textures);
    addParts(textures, TEXTURES.demonParts, demonParts());
  } else if (kind === 'widow') {
    createWidowTextures(textures);
    addParts(textures, WIDOW.skeleton, skeletonParts());
    addSheet(textures, WIDOW.melt, HERO_FRAME, strip(MELT_FRAMES, meltedHero), 7);
  } else if (kind === 'beelzebub') {
    createBeelzebubTexture(textures);
    addParts(textures, BEELZEBUB.skeleton, skeletonParts());
    addSheet(textures, BEELZEBUB.eaten, HERO_FRAME, strip(EATEN_FRAMES, eatenHero), 7);
  } else if (kind in FIEND_ART) {
    createFiendTexture(textures, kind as FiendKind);
    addParts(textures, victimTexture(kind), fiendParts(kind as FiendKind));
  }
}

/** O que já está na memória, por grupo, e as texturas de cada um. */
const ready = new Map<string, string[]>();

/**
 * Deixa na memória só os desenhos que o mundo atual usa. Todos juntos passam de 160 MB, e o celular trava
 * quando precisa trocar memória no meio do jogo.
 */
export function prepareTextures(textures: Textures, { themes, kinds }: Cast): void {
  const groups = new Map<string, () => void>([
    ['common', () => createCommonTextures(textures)],
    // Serve para mais de um ambiente, por isso é um grupo só dele.
    ...([...themes].some(isVomitTheme) ? [['vomitProps', () => createVomitProps(textures)] as const] : []),
    ...([...themes].some(isInfernoTheme) ? [['infernoProps', () => createInfernoProps(textures)] as const] : []),
    ...[...themes].map((theme) => [theme, () => createThemeTextures(textures, theme)] as const),
    ...[...kinds].map((kind) => [kind, () => createEnemyTextures(textures, kind)] as const),
  ]);
  for (const [name, keys] of ready) {
    if (groups.has(name)) continue;
    for (const key of keys) textures.remove(key);
    ready.delete(name);
  }
  for (const [name, create] of groups) {
    if (ready.has(name)) continue;
    const before = new Set(textures.getTextureKeys());
    create();
    ready.set(
      name,
      textures.getTextureKeys().filter((key) => !before.has(key)),
    );
  }
}
