import type Phaser from 'phaser';
import { cameraConfig } from '../../data';
import { TEXTURES } from '../placeholderTextures';
import { FRONT_FRAME, FRONT_SWAYS, swayFrame, type FrontKind } from './livingArt';
import type { Wind } from './Wind';
import { snap } from '../../core/pixelSnap';

const FACTOR = 1.45;
const DEPTH = 42;
/** Distância entre um objeto e outro, e quantos cobrem a tela mais larga. */
const SPACING = 176;
const COUNT = 7;
const ORDER: readonly FrontKind[] = [
  'weeds',
  'cross',
  'weeds',
  'fence',
  'weeds',
  'stone',
  'weeds',
  'weeds',
  'cross',
  'fence',
];

/** Silhuetas entre a câmera e o jogo. Ficam só na borda de baixo, sem tampar a ação. */
export class Foreground {
  private readonly front: Phaser.GameObjects.Image[];

  constructor(
    scene: Phaser.Scene,
    private readonly roomHeight: number,
  ) {
    this.front = Array.from({ length: COUNT }, () =>
      scene.add
        .image(0, 0, TEXTURES.front)
        .setOrigin(FRONT_FRAME.originX / FRONT_FRAME.width, FRONT_FRAME.originY / FRONT_FRAME.height)
        .setScrollFactor(0)
        .setDepth(DEPTH),
    );
  }

  update(camera: Phaser.Cameras.Scene2D.Camera, wind: Wind): void {
    const { scrollX, scrollY } = camera;
    const travel = scrollX * FACTOR;
    const base = this.roomHeight + cameraConfig.bottomMargin - scrollY + 8;
    const first = Math.floor(travel / SPACING) - 1;
    this.front.forEach((image, i) => {
      const slot = first + i;
      const kind = ORDER[(((slot * 7) % ORDER.length) + ORDER.length) % ORDER.length]!;
      const x = snap(slot * SPACING - travel + ((slot * 53) % 40));
      image.setPosition(x, base).setFrame(`${kind}-${swayFrame(wind.sway(slot * 60, 2.6), FRONT_SWAYS)}`);
    });
  }

  destroy(): void {
    for (const image of this.front) image.destroy();
  }
}
