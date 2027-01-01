import type Phaser from 'phaser';
import { viewOf } from '../../core/GameCamera';
import { cameraConfig, sceneryConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { Backdrop } from '../Backdrop';
import { BloodHall } from '../BloodHall';
import { CryptBackdrop } from '../CryptBackdrop';
import { TEXTURES } from '../placeholderTextures';
import { roomPixelSize, type RoomData, type RoomTheme } from '../roomData';
import { Ambience } from './Ambience';
import { Crows } from './Crows';
import { Foreground } from './Foreground';
import { GrassField } from './GrassField';
import { Wind } from './Wind';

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
};

/** Junta tudo o que se mexe no cenário. É só desenho: nada aqui muda as regras do jogo. */
export class LivingScenery {
  private readonly wind = new Wind();
  /** Capim, corvos e silhuetas da frente só existem ao ar livre. */
  private readonly outdoors: { grass: GrassField; crows: Crows; foreground: Foreground } | null;
  private readonly ambience: Ambience;
  private readonly leaves: Phaser.GameObjects.Particles.ParticleEmitter[];
  private readonly gloom: Phaser.GameObjects.Image;
  private backdrop: Backdrop | CryptBackdrop | BloodHall;
  private nextLeaf = 0;
  private leafIndex = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: RoomData,
    bus: EventBus,
  ) {
    this.backdrop = this.createBackdrop();
    this.outdoors =
      room.theme === 'graveyard'
        ? {
            grass: new GrassField(scene, room),
            crows: new Crows(scene, room, bus),
            foreground: new Foreground(scene, roomPixelSize(room).height),
          }
        : null;
    this.ambience = new Ambience(scene, room);
    const { texture, tints, speed, fall, life = 6000 } = FALLING[room.theme];
    // Só há luz perto do Paulinho; o resto do cenário cai no breu. Os personagens ficam por cima, com as cores cheias.
    const { strength, scale } = sceneryConfig.gloom;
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
          speedY: { min: 14 * fall, max: 42 * fall },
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
      grass.update(this.wind, scrollX, scrollX + width, player, dt);
      crows.update(player, width, dt);
      foreground.update(camera, this.wind);
    }
    this.gloom.setPosition(Math.round(player.x), Math.round(player.y - 30));
    // Na rajada caem mais folhas.
    this.nextLeaf -= dt * FALLING[this.room.theme].pace * (0.4 + this.wind.strength(scrollX) * 1.6);
    if (this.nextLeaf > 0) return;
    this.nextLeaf = sceneryConfig.leaves.every;
    this.leafIndex = (this.leafIndex + 1) % 3;
    const emitter = this.leaves[this.leafIndex === 0 ? 1 : 0]!;
    emitter.emitParticleAt(scrollX + width * (0.25 + Math.random() * 0.9), scrollY - 6 + Math.random() * 130, 1);
  }

  /** A tela mudou de tamanho: só o fundo depende dela. */
  resize(): void {
    this.backdrop.destroy();
    this.backdrop = this.createBackdrop();
  }

  private createBackdrop(): Backdrop | CryptBackdrop | BloodHall {
    const { theme } = this.room;
    if (theme === 'graveyard') return new Backdrop(this.scene);
    if (theme === 'blood') return new BloodHall(this.scene, this.room);
    const bottom = roomPixelSize(this.room).height + cameraConfig.bottomMargin - cameraConfig.viewHeight;
    return new CryptBackdrop(this.scene, theme, bottom);
  }
}
