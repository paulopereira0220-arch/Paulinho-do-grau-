import type Phaser from 'phaser';
import { cameraConfig } from '../data';
import { GRASS_VARIANTS, TEXTURES, TILE_FRAMES } from './placeholderTextures';
import { isSolid, roomPixelSize, TILE_SIZE, type RoomData } from './roomData';

/** Monta a sala na cena: tiles com colisão e parede em volta. */
export function buildRoom(scene: Phaser.Scene, room: RoomData): Phaser.Tilemaps.TilemapLayer {
  const size = roomPixelSize(room);
  paintSurroundings(scene, room, size);

  const data = room.tiles.map((row, y) =>
    [...row].map((_, x) => {
      if (!isSolid(room, x, y)) return -1;
      return y > 0 && !isSolid(room, x, y - 1) ? TILE_FRAMES.ground : TILE_FRAMES.wall;
    }),
  );
  const map = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
  const tileset = map.addTilesetImage(TEXTURES.tiles, TEXTURES.tiles, TILE_SIZE, TILE_SIZE);
  const layer = tileset && map.createLayer(0, tileset, 0, 0);
  if (!layer) throw new Error(`Não foi possível montar a sala ${room.id}`);
  layer.setCollisionByExclusion([-1]);
  growGrass(scene, room);
  return layer as Phaser.Tilemaps.TilemapLayer;
}

/** Capim sobre o chão, um pouco à frente do personagem. Só enfeite, sem colisão. */
function growGrass(scene: Phaser.Scene, room: RoomData): void {
  const data = room.tiles.map((row, y) =>
    [...row].map((_, x) => {
      if (isSolid(room, x, y) || !isSolid(room, x, y + 1)) return -1;
      // Conta fixa por posição: o capim é sempre igual, mas não parece repetido.
      const pick = (x * 37 + y * 17 + ((x * x) % 11)) % 10;
      return pick < GRASS_VARIANTS ? pick : -1;
    }),
  );
  const map = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
  const tileset = map.addTilesetImage(TEXTURES.grass, TEXTURES.grass, TILE_SIZE, TILE_SIZE);
  if (tileset) map.createLayer(0, tileset, 0, 0)?.setDepth(11);
}

/** Em telas mais largas que a sala, a sobra vira parede em vez de vazio. */
function paintSurroundings(scene: Phaser.Scene, room: RoomData, size: { width: number; height: number }): void {
  const margin = cameraConfig.maxViewWidth;
  const wall = (x: number, y: number, width: number, height: number) =>
    scene.add.tileSprite(x, y, width, height, TEXTURES.wall).setOrigin(0);
  wall(-margin, -margin, margin, size.height + margin * 2);
  wall(size.width, -margin, margin, size.height + margin * 2);
  wall(0, -margin, size.width, margin);
  wall(0, size.height, size.width, margin);

  // Passagem escura do lado de fora de cada porta lateral.
  for (const { area } of room.doors) {
    const y = area.y * TILE_SIZE;
    const height = area.h * TILE_SIZE;
    if (area.x === 0) scene.add.rectangle(-margin, y, margin, height, 0x05070c).setOrigin(0);
    if ((area.x + area.w) * TILE_SIZE === size.width) {
      scene.add.rectangle(size.width, y, margin, height, 0x05070c).setOrigin(0);
    }
  }
}
