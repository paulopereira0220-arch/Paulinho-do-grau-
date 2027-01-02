import type Phaser from 'phaser';
import type { Health } from '../core/components/Health';
import type { Posture } from '../core/components/Posture';
import { snap } from '../core/pixelSnap';

const DEFAULT_WIDTH = 32;

interface Measured {
  readonly health: Health;
  readonly posture: Posture;
  readonly isExecutable: boolean;
  readonly isCounterOpen: boolean;
  /** Quanto falta para poder ser agarrado, de 0 a 1. Sem isso, ou é chefe ou já pode desde o começo. */
  readonly grabReady?: number | null;
}

/** Barrinhas de vida, agarrão e postura sobre o inimigo, e o sinal de que ele pode ser executado. */
export class EnemyBars {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly width = DEFAULT_WIDTH,
  ) {
    this.graphics = scene.add.graphics().setDepth(20);
  }

  draw(
    x: number,
    y: number,
    { health, posture, isExecutable, isCounterOpen, grabReady = null }: Measured,
    visible: boolean,
    dt: number,
  ): void {
    this.time += dt;
    const g = this.graphics.clear();
    if (!visible) return;
    const left = snap(x - this.width / 2);
    const top = snap(y);
    // A barra amarela entra entre a vida e a postura, empurrando a vida para cima.
    const life = grabReady === null ? top : top - 4;
    g.fillStyle(0x0b0e16, 0.85).fillRect(left - 1, life - 1, this.width + 2, top - life + 8);
    g.fillStyle(0xb9bcc0).fillRect(left, life, Math.ceil((this.width * health.current) / health.max), 3);
    if (grabReady !== null) {
      const full = grabReady === 1;
      const bright = full && Math.sin(this.time * 14) > 0;
      g.fillStyle(0xffc21e, 0.22).fillRect(left, top, this.width, 3);
      g.fillStyle(bright ? 0xfff2b0 : full ? 0xffd23e : 0xe0a010).fillRect(
        left,
        top,
        Math.floor(this.width * grabReady),
        3,
      );
    }
    // A postura esvazia do meio para fora, para não ser confundida com a vida.
    const broken = Math.round((this.width * (posture.max - posture.current)) / posture.max);
    g.fillStyle(0xe8edf2, 0.25).fillRect(left, top + 4, this.width, 2);
    g.fillStyle(0xe8edf2).fillRect(left + Math.round((this.width - broken) / 2), top + 4, broken, 2);
    if (!isExecutable && !isCounterOpen) return;
    const beat = Math.sin(this.time * 12) > 0 ? 1 : 0;
    const middle = snap(x);
    g.fillStyle(isExecutable ? 0xd02a22 : 0xffd23e);
    g.fillTriangle(middle - 6, life - 14 + beat, middle + 6, life - 14 + beat, middle, life - 5 + beat);
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
