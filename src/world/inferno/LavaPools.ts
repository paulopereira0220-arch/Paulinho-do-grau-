import Phaser from 'phaser';
import { TEXTURES } from '../placeholderTextures';
import { TILE_CHARS, TILE_SIZE, type RoomData } from '../roomData';
import { LAVA_POOL } from './infernoArt';

/** Quanto a lava sobe acima do tile, para encostar na pedra dos lados. */
const SWELL = 4;

/** Na caverna, o que fere no fundo dos buracos é lava: corre, sobe e desce, e acende tudo em volta. A regra é a dos espinhos. */
export class LavaPools {
  private readonly pools: {
    body: Phaser.GameObjects.TileSprite;
    crest: Phaser.GameObjects.Rectangle;
    light: Phaser.GameObjects.Image;
    top: number;
  }[] = [];

  constructor(scene: Phaser.Scene, room: RoomData) {
    const hot = (x: number, y: number) => room.tiles[y]?.[x] === TILE_CHARS.spikes;
    room.tiles.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!hot(x, y) || hot(x, y - 1)) continue;
        const start = x;
        while (hot(x + 1, y)) x++;
        let deep = 1;
        while (hot(start, y + deep)) deep++;
        const [left, top, width] = [start * TILE_SIZE, y * TILE_SIZE, (x - start + 1) * TILE_SIZE];
        this.pools.push({
          top,
          body: scene.add
            .tileSprite(left, top - SWELL, width, deep * TILE_SIZE + SWELL, LAVA_POOL)
            .setOrigin(0)
            .setDepth(7.8),
          crest: scene.add
            .rectangle(left, top - SWELL, width, 1, 0xfff0a0)
            .setOrigin(0)
            .setDepth(7.9),
          light: scene.add
            .image(left + width / 2, top, TEXTURES.glow)
            .setScale(width / 40, 3)
            .setTint(0xff6a18)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(7.6),
        });
      }
    });
  }

  render(time: number): void {
    this.pools.forEach(({ body, crest, light, top }, i) => {
      const lift = Math.round(Math.sin(time * 1.4 + i) * 1.4);
      body.tilePositionX = Math.round(time * 11 + i * 37) + Math.sin(time * 0.8 + i) * 4;
      body.tilePositionY = Math.round(Math.sin(time * 0.6 + i) * 3);
      body.y = top - SWELL - lift;
      crest.y = body.y;
      light.setAlpha(0.42 + Math.sin(time * 2.3 + i * 2) * 0.07);
    });
  }
}
