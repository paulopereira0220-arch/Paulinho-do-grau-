import type Phaser from 'phaser';
import { playerViewConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import { smooth } from '../world/cameraMath';
import { playerFrame, TEXTURES } from '../world/placeholderTextures';
import { HERO_FRAME } from './heroArtist';
import { HERO_POSES } from './heroPoses';
import type { Player } from './Player';
import type { PlayerStateName } from './states/types';

const TRAIL_TINT = 0xd02a22;

/** Só o desenho do jogador. Pode ser trocado por sprites sem mexer na lógica. */
export class PlayerView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly unsubscribe: (() => void)[];
  /** Sombras vermelhas do dash, sempre as mesmas, reaproveitadas. */
  private readonly trail: { image: Phaser.GameObjects.Image; life: number }[];
  private nextTrail = 0;
  private trailIndex = 0;
  /** 1 = normal; menor que 1 = achatado; maior que 1 = esticado. */
  private stretch = 1;
  private animation: PlayerStateName = 'idle';
  private time = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly player: Player,
    bus: EventBus,
  ) {
    const create = () =>
      scene.add
        .image(0, 0, TEXTURES.player, playerFrame('idle', 0))
        .setOrigin(HERO_FRAME.originX / HERO_FRAME.width, HERO_FRAME.originY / HERO_FRAME.height);
    this.trail = Array.from({ length: playerViewConfig.trail.count }, () => ({
      image: create().setDepth(9).setTintFill(TRAIL_TINT).setVisible(false),
      life: 0,
    }));
    this.image = create().setDepth(10);
    this.unsubscribe = [
      bus.on('player:jumped', () => (this.stretch = playerViewConfig.jumpStretch)),
      bus.on('player:landed', () => (this.stretch = playerViewConfig.landSquash)),
    ];
  }

  render(x: number, y: number, dt: number): void {
    const { state, facing } = this.player;
    this.time = state === this.animation ? this.time + dt : 0;
    this.animation = state;
    const frame = Math.floor(this.time * playerViewConfig.animations[state].fps) % HERO_POSES[state].length;
    this.stretch = smooth(this.stretch, 1, playerViewConfig.squashTime, dt);
    this.image
      .setFrame(playerFrame(state, frame))
      .setPosition(Math.round(x), Math.round(y))
      .setScale(facing / this.stretch, this.stretch);
    this.updateTrail(dt);
  }

  destroy(): void {
    for (const cancel of this.unsubscribe) cancel();
    for (const { image } of this.trail) image.destroy();
    this.image.destroy();
  }

  private updateTrail(dt: number): void {
    const { interval, life, alpha } = playerViewConfig.trail;
    for (const ghost of this.trail) {
      ghost.life = Math.max(0, ghost.life - dt);
      ghost.image.setVisible(ghost.life > 0).setAlpha((ghost.life / life) * alpha);
    }
    this.nextTrail -= dt;
    if (this.player.state !== 'dash' || this.nextTrail > 0) return;
    this.nextTrail = interval;
    const ghost = this.trail[this.trailIndex]!;
    this.trailIndex = (this.trailIndex + 1) % this.trail.length;
    ghost.life = life;
    ghost.image
      .setFrame(this.image.frame.name)
      .setPosition(this.image.x, this.image.y)
      .setScale(this.image.scaleX, this.image.scaleY)
      .setVisible(true)
      .setAlpha(alpha);
  }
}
