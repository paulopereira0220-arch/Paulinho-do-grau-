import type Phaser from 'phaser';
import { viewOf } from '../../core/GameCamera';
import { cameraConfig, sceneryConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { Backdrop } from '../Backdrop';
import { BloodHall } from '../BloodHall';
import { CryptBackdrop } from '../CryptBackdrop';
import { TEXTURES } from '../placeholderTextures';
import {
  isInfernoTheme,
  isOutdoors,
  isPaintedTheme,
  isValeTheme,
  isVomitTheme,
  roomPixelSize,
  type RoomData,
  type RoomTheme,
} from '../roomData';
import { ValeBackdrop } from '../vale/ValeBackdrop';
import { InfernoBackdrop } from '../inferno/InfernoBackdrop';
import { VomitBackdrop } from '../vomit/VomitBackdrop';
import { Ambience } from './Ambience';
import { Crows } from './Crows';
import { Foreground } from './Foreground';
import { GrassField } from './GrassField';
import { GRASS_LOOKS, type GrassTheme } from './livingArt';
import { Wind } from './Wind';
import { snap } from '../../core/pixelSnap';

/** O que cai no ar de cada ambiente: folhas lá fora, poeira na cripta e neve perto do chefe. No salão do demônio pinga sangue. */
const FALLING: Record<
  RoomTheme,
  { texture: string; tints: number[]; speed: number; fall: number; pace: number; life?: number }
> = {
  graveyard: {
    texture: TEXTURES.leaf,
    tints: [0x8b7440, 0xb89a55, 0x6b5a34, 0x5c7f72],
    speed: 1,
    fall: 1,
    pace: 1,
  },
  crypt: { texture: TEXTURES.spark, tints: [0x6f8479, 0x4d5f57], speed: 0.16, fall: 0.5, pace: 0.5 },
  frost: { texture: TEXTURES.spark, tints: [0xffffff, 0xcfeaf6, 0x9ccbe2], speed: 0.5, fall: 1.5, pace: 2.6 },
  blood: {
    texture: TEXTURES.spark,
    tints: [0xc01410, 0x8a0c0a, 0xe02a1c],
    speed: 0.03,
    fall: 4,
    pace: 1.2,
    life: 1500,
  },
  // No Vale o ar sobe: vaga-lumes na floresta, fagulhas das velas na caverna e pólen no pântano.
  swamp: { texture: TEXTURES.spark, tints: [0xc8ff60, 0xffc050, 0x50ffd0], speed: 0.14, fall: -0.45, pace: 2.4 },
  waxcave: { texture: TEXTURES.spark, tints: [0xffd060, 0xff9030, 0x8cff50], speed: 0.1, fall: -0.7, pace: 2.2 },
  titans: { texture: TEXTURES.leaf, tints: [0x9abc38, 0xd4e878, 0x5c8c28, 0xa01812], speed: 0.6, fall: 0.8, pace: 1.3 },
  // No Vômito do Belzebu voam pétalas mortas, poeira vermelha dos vitrais e brasas de sangue.
  terrace: {
    texture: TEXTURES.leaf,
    tints: [0x9c1018, 0x6e3420, 0xc83a2a, 0x3a1810],
    speed: 0.9,
    fall: 0.9,
    pace: 1.9,
  },
  belfry: { texture: TEXTURES.spark, tints: [0xd83a50, 0x7c8474, 0xffb060], speed: 0.14, fall: 0.5, pace: 1.6 },
  fountain: { texture: TEXTURES.spark, tints: [0xff3018, 0xff7a30, 0xa01010], speed: 0.12, fall: -0.8, pace: 2.8 },
  // No Inferno Absoluto chove cinza no portão, e as brasas sobem da lava e do chão do salão.
  gate: { texture: TEXTURES.spark, tints: [0x8a8084, 0xff5030, 0x5c5054], speed: 0.6, fall: 0.9, pace: 2.4 },
  lava: { texture: TEXTURES.spark, tints: [0xffd060, 0xff8020, 0xff4010], speed: 0.16, fall: -1.3, pace: 4.2 },
  throne: { texture: TEXTURES.spark, tints: [0xff3060, 0xff80a0, 0xc01030], speed: 0.1, fall: -0.7, pace: 2.6 },
};
const RISING_FROM = 130;

type RoomBackdrop = Backdrop | CryptBackdrop | BloodHall | ValeBackdrop | VomitBackdrop | InfernoBackdrop;

/** Junta tudo o que se mexe no cenário. É só desenho: nada aqui muda as regras do jogo. */
export class LivingScenery {
  private readonly wind = new Wind();
  /** Capim, corvos e silhuetas da frente só existem ao ar livre. */
  private readonly outdoors: { grass: GrassField | null; crows: Crows; foreground: Foreground } | null;
  private readonly ambience: Ambience;
  private readonly leaves: Phaser.GameObjects.Particles.ParticleEmitter[];
  private readonly gloom: Phaser.GameObjects.Image;
  private backdrop: RoomBackdrop;
  private nextLeaf = 0;
  private leafIndex = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: RoomData,
    bus: EventBus,
  ) {
    this.backdrop = this.createBackdrop();
    this.outdoors = isOutdoors(room.theme)
      ? {
          grass: room.theme in GRASS_LOOKS ? new GrassField(scene, room, room.theme as GrassTheme) : null,
          crows: new Crows(scene, room, bus),
          foreground: new Foreground(scene, roomPixelSize(room).height),
        }
      : null;
    this.ambience = new Ambience(scene, room);
    const { texture, tints, speed, fall, life = 6000 } = FALLING[room.theme];
    // Só há luz perto do Paulinho; o resto do cenário cai no breu. Os personagens ficam por cima, com as cores cheias.
    const { scale } = sceneryConfig.gloom;
    const world = isValeTheme(room.theme) ? 'vale' : isVomitTheme(room.theme) ? 'vomit' : 'inferno';
    const strength = sceneryConfig.gloom[isPaintedTheme(room.theme) ? world : 'strength'];
    this.gloom = scene.add.image(0, 0, TEXTURES.gloom).setScale(scale).setAlpha(strength).setDepth(7.5);
    // Atrás e na frente do personagem, para dar profundidade.
    this.leaves = [
      { depth: 5, scale: 1 },
      { depth: 41, scale: 1.7 },
    ].map(({ depth, scale }) =>
      scene.add
        .particles(0, 0, texture, {
          emitting: false,
          lifespan: life,
          speedX: { min: -115 * scale * speed, max: -55 * scale * speed },
          speedY: { min: Math.min(14 * fall, 42 * fall), max: Math.max(14 * fall, 42 * fall) },
          rotate: { start: 0, end: 720 },
          scale,
          tint: tints,
          maxAliveParticles: Math.round(sceneryConfig.leaves.max / 2),
        })
        .setDepth(depth),
    );
  }

  update(player: { x: number; y: number }, dt: number): void {
    const camera = this.scene.cameras.main;
    const { scrollX, scrollY } = camera;
    const { width } = viewOf(this.scene);
    this.wind.update(dt);
    this.backdrop.update(scrollX, this.wind, scrollY, player);
    this.ambience.update(this.wind, player, dt);
    if (this.outdoors) {
      const { grass, crows, foreground } = this.outdoors;
      grass?.update(this.wind, scrollX, scrollX + width, player, dt);
      crows.update(player, width, dt);
      foreground.update(camera, this.wind);
    }
    this.gloom.setPosition(snap(player.x), snap(player.y - 30));
    // Na rajada caem mais folhas.
    this.nextLeaf -= dt * FALLING[this.room.theme].pace * (0.4 + this.wind.strength(scrollX) * 1.6);
    if (this.nextLeaf > 0) return;
    this.nextLeaf = sceneryConfig.leaves.every;
    this.leafIndex = (this.leafIndex + 1) % 3;
    const emitter = this.leaves[this.leafIndex === 0 ? 1 : 0]!;
    const from = FALLING[this.room.theme].fall < 0 ? RISING_FROM : -6;
    emitter.emitParticleAt(scrollX + width * (0.25 + Math.random() * 0.9), scrollY + from + Math.random() * 130, 1);
  }

  /** A tela mudou de tamanho: só o fundo depende dela. */
  resize(): void {
    this.backdrop.destroy();
    this.backdrop = this.createBackdrop();
  }

  private createBackdrop(): RoomBackdrop {
    const { theme } = this.room;
    if (theme === 'graveyard') return new Backdrop(this.scene);
    if (theme === 'blood') return new BloodHall(this.scene, this.room);
    const bottom = roomPixelSize(this.room).height + cameraConfig.bottomMargin - cameraConfig.viewHeight;
    if (isValeTheme(theme)) return new ValeBackdrop(this.scene, theme, bottom);
    if (isVomitTheme(theme)) return new VomitBackdrop(this.scene, theme, bottom);
    if (isInfernoTheme(theme)) return new InfernoBackdrop(this.scene, theme, bottom);
    return new CryptBackdrop(this.scene, theme, bottom);
  }
}
