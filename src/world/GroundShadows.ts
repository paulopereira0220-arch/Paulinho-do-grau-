import type Phaser from 'phaser';
import { TEXTURES } from './placeholderTextures';
import { isSolidAt, TILE_SIZE, type RoomData } from './roomData';
import { snap } from '../core/pixelSnap';

/** Distância do chão em que a sombra some. */
const REACH = 130;
const DEPTH = 7;

interface Caster {
  x: number;
  y: number;
  width: number;
}

/** Sombra no chão embaixo de cada personagem. No ar ela encolhe: ajuda a ver onde se vai cair. */
export class GroundShadows {
  private readonly images: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: RoomData,
  ) {}

  render(casters: readonly Caster[]): void {
    while (this.images.length < casters.length) {
      this.images.push(this.scene.add.image(0, 0, TEXTURES.groundShadow).setDepth(DEPTH));
    }
    this.images.forEach((image, i) => {
      const caster = casters[i];
      const floor = caster && this.floorBelow(caster);
      image.setVisible(typeof floor === 'number');
      if (!caster || typeof floor !== 'number') return;
      const closeness = 1 - (floor - caster.y) / REACH;
      // A luz vem da esquerda: a sombra puxa um pouco para a direita.
      image
        .setPosition(snap(caster.x + 3), floor + 1)
        .setScale((caster.width / image.width) * (0.5 + closeness * 0.5), 1)
        .setAlpha(0.25 + closeness * 0.65);
    });
  }

  private floorBelow({ x, y }: Caster): number | null {
    for (let ty = Math.floor((y + 1) / TILE_SIZE); ty * TILE_SIZE - y < REACH; ty++) {
      if (isSolidAt(this.room, x, ty * TILE_SIZE + 1)) return ty * TILE_SIZE;
      if (ty >= this.room.tiles.length) return null;
    }
    return null;
  }
}
