import Phaser from 'phaser';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';

const COUNT = 24;
const MAX_PER_ENEMY = 8;
/** Tempo solto no ar antes de voar até o Paulinho. */
const LOOSE = 0.35;
const TRAVEL = 0.45;

interface Mote {
  image: Phaser.GameObjects.Image;
  time: number;
  from: { x: number; y: number };
  drift: { x: number; y: number };
}

/** Cinzas que saem dos mortos e voam até o Paulinho. É só enfeite: o valor já foi somado. */
export class AshMotes {
  private readonly motes: Mote[];
  private readonly stop: () => void;
  private next = 0;

  constructor(scene: Phaser.Scene, bus: EventBus) {
    this.motes = Array.from({ length: COUNT }, () => ({
      image: scene.add.image(0, 0, TEXTURES.spark).setTint(0xdfe6e8).setDepth(13).setVisible(false),
      time: Infinity,
      from: { x: 0, y: 0 },
      drift: { x: 0, y: 0 },
    }));
    this.stop = bus.on('enemy:died', ({ x, y, ashes }) => {
      for (let i = 0; i < Math.min(ashes, MAX_PER_ENEMY); i++) {
        const mote = this.motes[this.next++ % COUNT]!;
        mote.time = -i * 0.04;
        mote.from = { x, y };
        mote.drift = { x: (Math.random() - 0.5) * 70, y: -10 - Math.random() * 44 };
      }
    });
  }

  render(dt: number, player: { x: number; y: number }): void {
    for (const mote of this.motes) {
      if (mote.time > LOOSE + TRAVEL) {
        mote.image.setVisible(false);
        continue;
      }
      mote.time += dt;
      const loose = Phaser.Math.Clamp(mote.time / LOOSE, 0, 1);
      const pull = Phaser.Math.Clamp((mote.time - LOOSE) / TRAVEL, 0, 1) ** 2;
      const x = mote.from.x + mote.drift.x * Math.sqrt(loose);
      const y = mote.from.y + mote.drift.y * Math.sqrt(loose);
      mote.image
        .setVisible(mote.time > 0)
        .setPosition(Phaser.Math.Linear(x, player.x, pull), Phaser.Math.Linear(y, player.y - 24, pull));
    }
  }

  destroy(): void {
    this.stop();
  }
}
