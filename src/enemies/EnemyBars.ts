import type Phaser from 'phaser';
import type { Health } from '../core/components/Health';
import type { Posture } from '../core/components/Posture';

const WIDTH = 32;

interface Measured {
  readonly health: Health;
  readonly posture: Posture;
  readonly isExecutable: boolean;
  readonly isCounterOpen: boolean;
}

/** Barrinhas de vida e postura sobre o inimigo, e o sinal de que ele pode ser executado. */
export class EnemyBars {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(20);
  }

  draw(
    x: number,
    y: number,
    { health, posture, isExecutable, isCounterOpen }: Measured,
    visible: boolean,
    dt: number,
  ): void {
    this.time += dt;
    const g = this.graphics.clear();
    if (!visible) return;
    const left = Math.round(x - WIDTH / 2);
    const top = Math.round(y);
    g.fillStyle(0x0b0e16, 0.85).fillRect(left - 1, top - 1, WIDTH + 2, 8);
    g.fillStyle(0xb9bcc0).fillRect(left, top, Math.ceil((WIDTH * health.current) / health.max), 3);
    // A postura esvazia do meio para fora, para não ser confundida com a vida.
    const broken = Math.round((WIDTH * (posture.max - posture.current)) / posture.max);
    g.fillStyle(0xe8edf2, 0.25).fillRect(left, top + 4, WIDTH, 2);
    g.fillStyle(0xe8edf2).fillRect(left + Math.round((WIDTH - broken) / 2), top + 4, broken, 2);
    if (!isExecutable && !isCounterOpen) return;
    const beat = Math.sin(this.time * 12) > 0 ? 1 : 0;
    const middle = Math.round(x);
    g.fillStyle(isExecutable ? 0xd02a22 : 0xffd23e);
    g.fillTriangle(middle - 6, top - 14 + beat, middle + 6, top - 14 + beat, middle, top - 5 + beat);
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
