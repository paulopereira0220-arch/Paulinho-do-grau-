import Phaser from 'phaser';
import { BEELZEBUB, LOOSE_FRAMES } from '../enemies/beelzebub/beelzebubArt';
import { snap } from '../core/pixelSnap';

const WING_FPS = 17;
/** Em quanto tempo cada mosca alcança o lugar dela: umas chegam antes, outras ficam para trás. */
const LAG = { min: 0.05, max: 0.2 } as const;

interface Fly {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  angle: number;
  turn: number;
  reach: number;
  lag: number;
  phase: number;
}

/** Nuvem das moscas do GIF do dono em volta de um ponto. Só desenho: quem machuca são os projéteis. */
export class FlyCloud {
  private readonly flies: Fly[];
  private time = 0;
  private placed = false;

  constructor(scene: Phaser.Scene, count: number, depths: readonly [behind: number, front: number]) {
    this.flies = Array.from({ length: count }, (_, i) => ({
      image: scene.add
        .image(0, 0, BEELZEBUB.sheet, 'fly-0')
        .setDepth(depths[i % 2]!)
        .setVisible(false),
      x: 0,
      y: 0,
      angle: (i / count) * Math.PI * 2,
      turn: (i % 2 ? 1 : -1) * Phaser.Math.FloatBetween(2.6, 5.2),
      reach: Phaser.Math.FloatBetween(0.45, 1),
      lag: Phaser.Math.FloatBetween(LAG.min, LAG.max),
      phase: Math.random() * 9,
    }));
  }

  /** `amount`, de 0 a 1, é quantas aparecem. */
  render(dt: number, at: { x: number; y: number }, spread: { x: number; y: number }, amount: number): void {
    this.time += dt;
    const shown = Math.round(amount * this.flies.length);
    this.flies.forEach((fly, i) => {
      fly.angle += fly.turn * dt;
      const x = at.x + Math.cos(fly.angle) * spread.x * fly.reach;
      const y = at.y + Math.sin(fly.angle * 1.37 + fly.phase) * spread.y * fly.reach;
      // Quem estava escondida aparece já no lugar, sem atravessar a sala.
      const follow = this.placed && fly.image.visible ? 1 - Math.exp(-dt / fly.lag) : 1;
      fly.x += (x - fly.x) * follow;
      fly.y += (y - fly.y) * follow;
      fly.image
        .setVisible(i < shown)
        .setFrame(`fly-${Math.floor(this.time * WING_FPS + fly.phase) % LOOSE_FRAMES.fly}`)
        .setPosition(snap(fly.x), snap(fly.y));
    });
    this.placed = true;
  }

  destroy(): void {
    for (const { image } of this.flies) image.destroy();
  }
}
