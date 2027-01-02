import Phaser from 'phaser';
import { TEXTURES } from '../placeholderTextures';
import { INFERNO_PROPS, infernoFrames } from './infernoArt';

/** Altura do assento, e dos olhos dentro do capuz, a partir dos pés do trono. */
const SEAT = 34;
const EYES = { up: 138, apart: 4 } as const;
const DRIPS = 7;

/** O trono do último salão e o vulto que espera sentado nele: respira, e abre os olhos para quem chega perto. Só desenho. */
export class ThroneView {
  private readonly throne: Phaser.GameObjects.Image;
  private readonly king: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  /** Luz rosada que cai do teto em cima dele. */
  private readonly beam: Phaser.GameObjects.Image;
  private readonly eyes: Phaser.GameObjects.Rectangle[];
  private readonly stare: Phaser.GameObjects.Image;
  private readonly drips: Phaser.GameObjects.Rectangle[];
  private awake = 0;
  private last = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly place: { x: number; y: number },
  ) {
    const { x, y } = place;
    const light = (py: number, tint: number, scale: number, depth: number) =>
      scene.add
        .image(x, py, TEXTURES.glow)
        .setTint(tint)
        .setScale(scale)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(depth);
    this.halo = light(y - 130, 0xff3068, 7.5, -3.1);
    this.beam = light(y - 250, 0xff9cc0, 1, -3.2).setScale(6.5, 9);
    this.throne = scene.add
      .image(x, y + 3, INFERNO_PROPS, 'throne-0')
      .setOrigin(0.5, 1)
      .setDepth(-3)
      .setTint(0xc8a0ac);
    this.king = scene.add
      .image(x, y - SEAT, INFERNO_PROPS, 'king-0')
      .setOrigin(0.5, 1)
      .setDepth(-2.9);
    this.eyes = [-1, 1].map(() => scene.add.rectangle(x, y, 3, 2, 0xffd060).setDepth(-2.7));
    this.stare = light(y - EYES.up, 0xff2010, 0.9, -2.6);
    this.drips = Array.from({ length: DRIPS }, () => scene.add.rectangle(x, y, 2, 4, 0xc01418).setDepth(-2.8));
  }

  render(time: number, hero: { x: number; y: number }): void {
    const { x, y } = this.place;
    const dt = time - this.last;
    this.last = time;
    const away = hero.x - x;
    const goal = Math.abs(away) < 260 ? 1 : 0;
    this.awake += (goal - this.awake) * (1 - Math.exp(-2.4 * dt));
    const frames = infernoFrames('king');
    const breath = time * 3.2;
    this.king.setFrame(`king-${Math.floor(breath) % frames}`);
    this.beam.setAlpha(0.5 + Math.sin(time * 0.7) * 0.06);
    this.halo.setAlpha(0.26 + Math.sin(time * 1.1) * 0.05 + this.awake * 0.12);
    // Os olhos seguem o Paulinho e piscam de vez em quando.
    const open = time % 4.7 < 0.13 ? 0 : this.awake;
    const look = Phaser.Math.Clamp(away / 60, -2, 2);
    const rise = Math.sin((breath / frames) * Math.PI * 2) * 1.5;
    this.eyes.forEach((eye, i) =>
      eye.setPosition(x + (i === 0 ? -1 : 1) * EYES.apart + look, y - EYES.up - rise).setAlpha(open),
    );
    this.stare.setPosition(x + look, y - EYES.up - rise).setAlpha(open * (0.75 + Math.sin(time * 9) * 0.1));
    this.drips.forEach((drip, i) => {
      const age = (time * 0.5 + i * 0.29) % 1.2;
      const fall = age * age * 46;
      drip.setPosition(x - 36 + ((i * 23) % 76), y - 48 + fall).setVisible(fall < 44);
    });
  }

  destroy(): void {
    for (const image of [this.throne, this.king, this.halo, this.beam, this.stare, ...this.eyes, ...this.drips])
      image.destroy();
  }
}
