import type Phaser from 'phaser';
import type { EventBus } from '../services/EventBus';
import { smooth } from '../world/cameraMath';
import { TEXTURES } from '../world/placeholderTextures';
import type { Player } from './Player';

const SQUASH_TIME = 0.07;

/** Só o desenho do jogador. Pode ser trocado por sprites sem mexer na lógica. */
export class PlayerView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly unsubscribe: (() => void)[];
  /** 1 = normal; menor que 1 = achatado; maior que 1 = esticado. */
  private stretch = 1;
  private lean = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly player: Player,
    bus: EventBus,
  ) {
    this.image = scene.add.image(0, 0, TEXTURES.player).setOrigin(0.5, 1).setDepth(10);
    this.unsubscribe = [
      bus.on('player:jumped', () => (this.stretch = 1.2)),
      bus.on('player:landed', () => (this.stretch = 0.78)),
    ];
  }

  render(x: number, y: number, dt: number): void {
    this.stretch = smooth(this.stretch, 1, SQUASH_TIME, dt);
    this.lean = smooth(this.lean, this.player.state === 'run' ? 5 * this.player.facing : 0, SQUASH_TIME, dt);
    this.image
      .setPosition(Math.round(x), Math.round(y))
      .setScale(this.player.facing / this.stretch, this.stretch)
      .setAngle(this.lean);
  }

  destroy(): void {
    for (const cancel of this.unsubscribe) cancel();
    this.image.destroy();
  }
}
