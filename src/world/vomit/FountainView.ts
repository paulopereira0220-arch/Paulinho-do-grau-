import Phaser from 'phaser';
import { TEXTURES } from '../placeholderTextures';
import { VOMIT_PROPS, vomitFrames } from './vomitArt';

/** Altura da borda da bacia e meia largura por onde o sangue transborda. */
const RIM = { up: 122, half: 96 } as const;
const DRIPS = 11;

/** A fonte dos três mortos: eles respiram, rangem e choram; o sangue transborda da bacia. Só desenho. */
export class FountainView {
  private readonly altar: Phaser.GameObjects.Image;
  private readonly dead: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly seal: Phaser.GameObjects.Image;
  private readonly drips: Phaser.GameObjects.Rectangle[];
  private beat = 0;
  private last = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly place: { x: number; y: number },
  ) {
    const { x, y } = place;
    const light = (py: number, tint: number, scale: number) =>
      scene.add
        .image(x, py, TEXTURES.glow)
        .setTint(tint)
        .setScale(scale)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(-2.6);
    this.altar = scene.add
      .image(x, y + 2, VOMIT_PROPS, 'fountain-0')
      .setOrigin(0.5, 1)
      .setDepth(-3);
    this.dead = scene.add
      .image(x, y + 2 - 118, VOMIT_PROPS, 'dead-0')
      .setOrigin(0.5, 150 / 178)
      .setDepth(-2.9);
    this.glow = light(y - 130, 0xff3018, 6.5);
    this.seal = light(y - 50, 0xff1408, 2.2);
    this.drips = Array.from({ length: DRIPS }, () => scene.add.rectangle(x, y, 2, 6, 0xa81410).setDepth(-2.7));
  }

  render(time: number, hero: { x: number; y: number }): void {
    const { x, y } = this.place;
    const close = Math.abs(hero.x - x) < 130;
    // Perto do Paulinho eles se agitam.
    this.beat += (time - this.last) * (close ? 11 : 6);
    this.last = time;
    this.dead.setFrame(`dead-${Math.floor(this.beat) % vomitFrames('dead')}`);
    this.glow.setAlpha(0.24 + Math.sin(time * 1.7) * 0.05 + (close ? 0.1 : 0));
    this.seal.setAlpha(0.2 + Math.max(0, Math.sin(this.beat * 0.8)) * 0.3);
    this.drips.forEach((drip, i) => {
      const at = ((i * 0.618) % 1) * 2 - 1;
      const edge = RIM.up - Math.sqrt(1 - at * at * 0.64) * 22;
      const age = (time * 0.8 + i * 0.37) % 1.4;
      const fall = age * age * 300;
      drip.setPosition(x + at * RIM.half, y - edge + fall).setVisible(fall < edge - 4);
    });
  }

  destroy(): void {
    for (const image of [this.altar, this.dead, this.glow, this.seal, ...this.drips]) image.destroy();
  }
}
