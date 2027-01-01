import Phaser from 'phaser';
import { GEYSER_FRAMES } from '../enemies/projectiles/projectileArt';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';

const BIRTH_MS = 460;

/** Os monstros das hordas saem de uma coluna de sangue: o chão brilha, borbulha e explode. Não fere. */
export class Summoning {
  private readonly stop: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: EventBus,
  ) {
    const cancel = [
      bus.on('horde:omen', ({ x, y, seconds }) => this.warn(x, y, seconds * 1000)),
      bus.on('horde:birth', ({ x, y }) => this.burst(x, y)),
    ];
    this.stop = () => cancel.forEach((off) => off());
  }

  destroy(): void {
    this.stop();
  }

  private warn(x: number, y: number, duration: number): void {
    const glow = this.scene.add
      .image(x, y - 2, TEXTURES.glow)
      .setScale(0.3, 0.2)
      .setTint(0xff2a14)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(46);
    this.scene.tweens.add({
      targets: glow,
      scaleX: 1.7,
      scaleY: 0.7,
      duration,
      ease: 'Sine.in',
      onComplete: () => glow.destroy(),
    });
  }

  private burst(x: number, y: number): void {
    const column = this.scene.add
      .image(x, y + 1, TEXTURES.geyser, '0')
      .setOrigin(0.5, 1)
      .setDepth(11);
    this.scene.tweens.addCounter({
      from: 0,
      to: GEYSER_FRAMES - 0.01,
      duration: BIRTH_MS,
      onUpdate: (tween) => column.setFrame(`${Math.floor(tween.getValue() ?? 0)}`),
      onComplete: () => column.destroy(),
    });
  }
}
