import Phaser from 'phaser';
import { TEXTURES } from './placeholderTextures';
import { PORTAL_FRAME, PORTAL_FRAMES, PORTAL_MIDDLE } from './portalArt';

const OPEN_MS = 900;
const FPS = 14;
/** Ampliação do desenho: o portal é maior que o demônio. */
const SCALE = 1.5;
const MIDDLE = PORTAL_MIDDLE * SCALE;

/** Desenho do portal do chefe: rasga o ar, gira e suga brasas. As regras ficam em Exploration. */
export class PortalView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly floor: Phaser.GameObjects.Image;
  private readonly embers: { image: Phaser.GameObjects.Image; phase: number; speed: number }[];
  private time = 0;
  /** De 0 (fechado) a 1 (aberto). Passa de 1 quando engole o Paulinho. */
  private readonly size = { value: 1 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    opening: boolean,
  ) {
    const light = (width: number, height: number, depth: number, tint: number) =>
      scene.add
        .image(x, y - MIDDLE, TEXTURES.glow)
        .setScale(width, height)
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(depth);
    this.glow = light(4.6, 5.8, 7.6, 0xff6a1e);
    this.floor = light(4.4, 0.6, 7.7, 0xffa040).setY(y - 2);
    this.image = scene.add
      .image(x, y, TEXTURES.portal, '0')
      .setOrigin(PORTAL_FRAME.originX / PORTAL_FRAME.width, PORTAL_FRAME.originY / PORTAL_FRAME.height)
      .setDepth(7.7);
    this.embers = Array.from({ length: 22 }, (_, i) => ({
      image: scene.add
        .image(x, y, TEXTURES.spark)
        .setTint(i % 3 ? 0xff8a2a : 0xffe08a)
        .setDepth(7.8),
      phase: i / 22,
      speed: 0.35 + (i % 5) * 0.06,
    }));
    if (opening) {
      this.size.value = 0;
      scene.tweens.add({ targets: this.size, value: 1, duration: OPEN_MS, ease: 'Back.out' });
    }
    this.render(0);
  }

  /** Cresce de repente e some com quem entrou. */
  swallow(): void {
    this.scene.tweens.add({ targets: this.size, value: 1.35, duration: 260, ease: 'Sine.out' });
  }

  render(dt: number): void {
    this.time += dt;
    const { time, x, y } = this;
    const size = Math.max(0, this.size.value);
    this.image
      .setFrame(`${Math.floor(time * FPS) % PORTAL_FRAMES}`)
      // Abre primeiro como um corte na vertical.
      .setScale(size * size * SCALE, Math.min(size * 1.15, Math.max(1, size)) * SCALE);
    const beat = 1 + Math.sin(time * 5) * 0.06 + Math.sin(time * 13) * 0.03;
    this.glow.setAlpha(0.5 * Math.min(1, size) * beat).setScale(4.6 * size * beat, 5.8 * size);
    this.floor.setAlpha(0.45 * Math.min(1, size) * beat);
    for (const { image, phase, speed } of this.embers) {
      const t = (time * speed + phase) % 1;
      const angle = phase * 40 + t * 5;
      const reach = (1 - t) * 92;
      image
        .setVisible(size > 0.6)
        .setAlpha(Math.min(1, t * 4))
        .setPosition(
          Math.round(x + Math.cos(angle) * reach),
          Math.round(Math.min(y - 2, y - MIDDLE + Math.sin(angle) * reach)),
        );
    }
  }
}
