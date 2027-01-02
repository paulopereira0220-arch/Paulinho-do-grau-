import type Phaser from 'phaser';
import { viewOf } from '../core/GameCamera';
import { TEXTURES } from './placeholderTextures';
import { CRYPT_SIZE } from './cryptArt';
import type { Wind } from './scenery/Wind';
import { snap } from '../core/pixelSnap';

const WALL = 0.3;
const COLUMNS = 0.55;
/** Posição do andar na tela quando a câmera está no chão da sala. */
const FLOOR_Y = -10;

/** Fundo das salas fechadas. Sobe e desce com a câmera, para as torres parecerem altas. */
export class CryptBackdrop {
  private readonly wall: Phaser.GameObjects.TileSprite;
  private readonly columns: Phaser.GameObjects.TileSprite;
  private readonly fog: { sprite: Phaser.GameObjects.TileSprite; factor: number; drift: number }[];

  constructor(
    scene: Phaser.Scene,
    theme: 'crypt' | 'frost',
    /** Rolagem da câmera quando ela encosta no chão da sala. */
    private readonly bottom: number,
  ) {
    const { width, height } = viewOf(scene);
    const layer = (key: string, depth: number) =>
      scene.add.tileSprite(0, 0, width, height, key).setOrigin(0).setDepth(depth).setScrollFactor(0);
    const look = {
      crypt: [TEXTURES.cryptWall, TEXTURES.cryptColumns],
      frost: [TEXTURES.frostWall, TEXTURES.frostColumns],
    };
    this.wall = layer(look[theme][0]!, -25);
    this.columns = layer(look[theme][1]!, -16);
    this.fog = [
      { factor: 0.4, drift: 7, y: 150, alpha: 0.2, depth: -20 },
      { factor: 0.8, drift: 15, y: 224, alpha: 0.22, depth: -12 },
    ].map(({ factor, drift, y, alpha, depth }) => ({
      factor,
      drift,
      sprite: scene.add
        .tileSprite(0, y, width, 128, TEXTURES.fog)
        .setOrigin(0)
        .setDepth(depth)
        .setScrollFactor(0)
        .setAlpha(alpha)
        .setTint(theme === 'frost' ? 0xbfe4ff : 0xffffff),
    }));
  }

  update(scrollX: number, wind: Wind, scrollY: number): void {
    const up = scrollY - this.bottom;
    for (const [sprite, factor] of [
      [this.wall, WALL],
      [this.columns, COLUMNS],
    ] as const) {
      sprite.tilePositionX = snap(scrollX * factor);
      sprite.tilePositionY = snap(up * factor) - FLOOR_Y + CRYPT_SIZE.height;
    }
    for (const { sprite, factor, drift } of this.fog) {
      sprite.tilePositionX = snap(scrollX * factor + wind.seconds * drift);
    }
  }

  destroy(): void {
    for (const object of [this.wall, this.columns, ...this.fog.map(({ sprite }) => sprite)]) object.destroy();
  }
}
