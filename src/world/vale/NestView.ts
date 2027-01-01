import Phaser from 'phaser';
import { TEXTURES } from '../placeholderTextures';
import { NEST } from './valeArt';

export type NestKind = 'cocoon' | 'web' | 'eggs';
interface Place {
  x: number;
  y: number;
}

const ACID = 0xa8e020;

/** Enfeites vivos do ninho da Viúva: casulos que se debatem, teias e ovos de ácido. Só desenho. */
export class NestView {
  private readonly images: Phaser.GameObjects.Image[];
  private readonly update: (time: number, hero: Place) => void;

  constructor(scene: Phaser.Scene, kind: NestKind, place: Place, index: number, width: number) {
    const { x, y } = place;
    const image = scene.add.image(x, y, NEST, `${kind}-0`);
    this.images = [image];
    if (kind === 'web') {
      // Presa no canto: o lado vem da parede mais próxima.
      const right = x > width / 2;
      image
        .setOrigin(right ? 1 : 0, 0)
        .setFlipX(right)
        .setFrame(`web-${index % 2}`)
        .setY(y - 16)
        .setDepth(-4);
      this.update = (time) => image.setScale(1, 1 + Math.sin(time * 1.1 + index) * 0.02);
      return;
    }
    if (kind === 'cocoon') {
      image
        .setOrigin(0.5, 0)
        .setY(y - 16)
        .setDepth(2);
      const variant = index % 3;
      this.update = (time, hero) => {
        // Quem está dentro se debate mais quando o Paulinho chega perto.
        const near = Math.abs(hero.x - x) < 90;
        const awake = near || Math.sin(time * 0.7 + index * 2.3) > 0.2;
        image
          .setFrame(`cocoon-${variant * 4 + (awake ? Math.floor(time * (near ? 15 : 8) + index) % 4 : 0)}`)
          .setAngle(Math.sin(time * 1.3 + index * 1.7) * (near ? 4 : 2));
      };
      return;
    }
    image
      .setOrigin(0.5, 1)
      .setY(y + 3)
      .setDepth(4);
    const glow = scene.add
      .image(x, y - 16, TEXTURES.glow)
      .setTint(ACID)
      .setScale(1.9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7.6);
    this.images.push(glow);
    this.update = (time) => {
      image.setFrame(`eggs-${Math.floor(time * 5 + index * 2) % 6}`);
      glow.setAlpha(0.26 + Math.sin(time * 2.4 + index) * 0.08);
    };
  }

  render(time: number, hero: Place): void {
    this.update(time, hero);
  }

  destroy(): void {
    for (const image of this.images) image.destroy();
  }
}
