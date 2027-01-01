import type Phaser from 'phaser';
import { viewOf } from '../../core/GameCamera';
import { sceneryConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { Backdrop } from '../Backdrop';
import { TEXTURES } from '../placeholderTextures';
import { roomPixelSize, type RoomData } from '../roomData';
import { Crows } from './Crows';
import { Foreground } from './Foreground';
import { GrassField } from './GrassField';
import { Wind } from './Wind';

const LEAF_TINTS = [0x8b7440, 0xb89a55, 0x6b5a34, 0x5c7f72];

/** Junta tudo o que se mexe no cenário. É só desenho: nada aqui muda as regras do jogo. */
export class LivingScenery {
  private readonly wind = new Wind();
  private readonly grass: GrassField;
  private readonly crows: Crows;
  private readonly foreground: Foreground;
  private readonly leaves: Phaser.GameObjects.Particles.ParticleEmitter[];
  private readonly gloom: Phaser.GameObjects.Image;
  private backdrop: Backdrop;
  private nextLeaf = 0;
  private leafIndex = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    room: RoomData,
    bus: EventBus,
  ) {
    this.backdrop = new Backdrop(scene);
    this.grass = new GrassField(scene, room);
    this.crows = new Crows(scene, room, bus);
    this.foreground = new Foreground(scene, roomPixelSize(room).height);
    // Só há luz perto do Paulinho; o resto do cenário cai no breu. Os personagens ficam por cima, com as cores cheias.
    const { strength, scale } = sceneryConfig.gloom;
    this.gloom = scene.add.image(0, 0, TEXTURES.gloom).setScale(scale).setAlpha(strength).setDepth(7.5);
    // Folhas atrás e na frente do personagem, para dar profundidade.
    this.leaves = [
      { depth: 5, scale: 1 },
      { depth: 41, scale: 1.7 },
    ].map(({ depth, scale }) =>
      scene.add
        .particles(0, 0, TEXTURES.leaf, {
          emitting: false,
          lifespan: 6000,
          speedX: { min: -115 * scale, max: -55 * scale },
          speedY: { min: 14, max: 42 },
          rotate: { start: 0, end: 720 },
          scale,
          tint: LEAF_TINTS,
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
    this.backdrop.update(scrollX, this.wind);
    this.grass.update(this.wind, scrollX, scrollX + width, player, dt);
    this.crows.update(player, width, dt);
    this.foreground.update(camera, this.wind);
    this.gloom.setPosition(Math.round(player.x), Math.round(player.y - 30));
    // Na rajada caem mais folhas.
    this.nextLeaf -= dt * (0.4 + this.wind.strength(scrollX) * 1.6);
    if (this.nextLeaf > 0) return;
    this.nextLeaf = sceneryConfig.leaves.every;
    this.leafIndex = (this.leafIndex + 1) % 3;
    const emitter = this.leaves[this.leafIndex === 0 ? 1 : 0]!;
    emitter.emitParticleAt(scrollX + width * (0.25 + Math.random() * 0.9), scrollY - 6 + Math.random() * 130, 1);
  }

  /** A tela mudou de tamanho: só o fundo depende dela. */
  resize(): void {
    this.backdrop.destroy();
    this.backdrop = new Backdrop(this.scene);
  }
}
