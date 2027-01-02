import Phaser from 'phaser';
import { HALL } from './bloodHallArt';
import { TEXTURES } from './placeholderTextures';
import { isSolid, roomPixelSize, TILE_SIZE, type RoomData } from './roomData';
import type { Wind } from './scenery/Wind';
import { snap } from '../core/pixelSnap';

/** A parede anda um pouco mais devagar que as colunas, para dar fundura. */
const WALL = 0.85;
const RED = 0xff1e14;

/** Salão do demônio. Feito para salas de chão plano: colunas, porta e piso se encaixam na linha do chão. */
export class BloodHall {
  private readonly wall: Phaser.GameObjects.TileSprite;
  private readonly rest: Phaser.GameObjects.GameObject[];
  private readonly glow: Phaser.GameObjects.Image;
  private readonly lights: Phaser.GameObjects.Image[];

  constructor(
    private readonly scene: Phaser.Scene,
    room: RoomData,
  ) {
    let row = room.spawn.y;
    while (!isSolid(room, room.spawn.x, row)) row++;
    const floor = row * TILE_SIZE;
    const { width } = roomPixelSize(room);
    const layer = (key: string, y: number, height: number, depth: number) =>
      scene.add.tileSprite(0, y, width, height, key).setOrigin(0).setDepth(depth);
    this.wall = layer(TEXTURES.hallWall, floor - HALL.height, HALL.height, -25);
    const columns = layer(TEXTURES.hallColumns, floor - HALL.height, HALL.height, -16);
    const ground = layer(TEXTURES.hallFloor, floor, HALL.floorHeight, 1);
    const light = (x: number, y: number, scale: number, depth: number) =>
      scene.add
        .image(x, y, TEXTURES.glow)
        .setScale(scale)
        .setTint(RED)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(depth);
    // O clarão vermelho da referência acompanha o Paulinho; os outros ficam parados, pulsando.
    this.glow = light(0, 0, 4.6, -12);
    this.lights = [120, 452, 690].map((x) => light(x, floor - 54, 4, -20));
    this.rest = [columns, ground, this.glow, ...this.lights];
  }

  update(scrollX: number, wind: Wind, _scrollY: number, player: { x: number; y: number }): void {
    const { width, zoom } = this.scene.cameras.main;
    const limit = Math.max(0, scrollX + width / zoom / 2 - this.wall.width / 2);
    this.wall.tilePositionX = -snap(limit * (1 - WALL));
    const pulse = Math.sin(wind.seconds * 2.1);
    this.glow.setPosition(snap(player.x), snap(player.y - 46)).setAlpha(0.42 + pulse * 0.06);
    this.lights.forEach((light, i) => light.setAlpha(0.3 + Math.sin(wind.seconds * 1.7 + i * 2) * 0.08));
  }

  destroy(): void {
    for (const object of [this.wall, ...this.rest]) object.destroy();
  }
}
