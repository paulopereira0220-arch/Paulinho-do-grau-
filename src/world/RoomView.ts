import type Phaser from 'phaser';
import { cameraConfig } from '../data';
import { TEXTURES, tilesTexture } from './placeholderTextures';
import { isPaintedTheme, isSolid, roomPixelSize, TILE_SIZE, type RoomData } from './roomData';
import { edgeFrame, OPEN, TILE_FRAMES } from './tileArt';
import { VALE_TILES, valePiece } from './vale/valeTiles';

/** No adro a primeira linha é céu: não pende nada dela. */
const underSky = (room: RoomData, y: number): boolean => room.theme === 'terrace' && y === 0;

/** Monta a sala na cena: tiles com colisão e parede em volta. */
export function buildRoom(scene: Phaser.Scene, room: RoomData): Phaser.Tilemaps.TilemapLayer {
  const size = roomPixelSize(room);
  paintSurroundings(scene, room, size);

  const pick = isPaintedTheme(room.theme) ? valeTile : tileFrame;
  const data = room.tiles.map((row, y) => [...row].map((_, x) => pick(room, x, y)));
  const map = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
  const stone = tilesTexture(room.theme);
  const tileset = map.addTilesetImage(stone, stone, TILE_SIZE, TILE_SIZE);
  const layer = tileset && map.createLayer(0, tileset, 0, 0);
  if (!layer) throw new Error(`Não foi possível montar a sala ${room.id}`);
  layer.setCollisionByExclusion([-1]);
  if (isPaintedTheme(room.theme)) hangFringe(scene, room, stone);
  // No adro não há teto: a borda de cima segura o jogador, mas o que se vê é o céu.
  if (room.theme === 'terrace') layer.forEachTile((tile) => tile.setAlpha(tile.y === 0 ? 0 : 1));
  hangShadows(scene, room);
  return layer as Phaser.Tilemaps.TilemapLayer;
}

/** Quanto mais longe do ar, mais escura a pedra. Fora da sala conta como pedra. */
function tileFrame(room: RoomData, x: number, y: number): number {
  if (!isSolid(room, x, y)) return -1;
  const open = (dx: number, dy: number) => room.tiles[y + dy]?.[x + dx] !== undefined && !isSolid(room, x + dx, y + dy);
  const near = (distance: number) => {
    for (let dy = -distance; dy <= distance; dy++)
      for (let dx = -distance; dx <= distance; dx++) if (open(dx, dy)) return true;
    return false;
  };
  if (!near(1)) return near(2) ? TILE_FRAMES.shade : TILE_FRAMES.deep;
  const mask =
    (open(0, -1) ? OPEN.up : 0) |
    (open(1, 0) ? OPEN.right : 0) |
    (open(0, 1) ? OPEN.down : 0) |
    (open(-1, 0) ? OPEN.left : 0);
  return edgeFrame(mask, x * 7 + y * 13);
}

/** No Vale e no Vômito do Belzebu a pedra é um desenho grande cortado em tiles: por isso a textura continua de um para o outro. */
function valeTile(room: RoomData, x: number, y: number): number {
  const frame = tileFrame(room, x, y);
  if (frame < 0) return frame;
  const row =
    frame === TILE_FRAMES.shade ? VALE_TILES.shade : frame === TILE_FRAMES.deep ? VALE_TILES.deep : frame % 16;
  return row * VALE_TILES.columns + valePiece(x, y);
}

/** Musgo, cera e sangue que pendem debaixo das plataformas e do teto. */
function hangFringe(scene: Phaser.Scene, room: RoomData, stone: string): void {
  const data = room.tiles.map((row, y) =>
    [...row].map((_, x) =>
      y > 0 && !underSky(room, y - 1) && !isSolid(room, x, y) && isSolid(room, x, y - 1)
        ? VALE_TILES.fringe * VALE_TILES.columns + valePiece(x, y)
        : -1,
    ),
  );
  const map = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
  const tileset = map.addTilesetImage(stone, stone, TILE_SIZE, TILE_SIZE);
  if (tileset) map.createLayer(0, tileset, 0, 0)?.setDepth(3.5);
}

/** Uma faixa de sombra debaixo de cada plataforma e do teto. */
function hangShadows(scene: Phaser.Scene, room: RoomData): void {
  room.tiles.forEach((row, y) => {
    if (underSky(room, y)) return;
    const hangs = (x: number) => isSolid(room, x, y) && y + 1 < room.tiles.length && !isSolid(room, x, y + 1);
    for (let x = 0; x < row.length; x++) {
      if (!hangs(x)) continue;
      const start = x;
      while (hangs(x + 1)) x++;
      scene.add
        .image(start * TILE_SIZE, (y + 1) * TILE_SIZE, TEXTURES.overhang)
        .setOrigin(0)
        .setScale(x - start + 1, 1)
        .setDepth(3);
    }
  });
}

/** Em telas mais largas que a sala, a sobra vira parede em vez de vazio. */
function paintSurroundings(scene: Phaser.Scene, room: RoomData, size: { width: number; height: number }): void {
  const margin = cameraConfig.maxViewWidth;
  const wall = (x: number, y: number, width: number, height: number) =>
    scene.add.rectangle(x, y, width, height, 0x04080a).setOrigin(0);
  wall(-margin, -margin, margin, size.height + margin * 2);
  wall(size.width, -margin, margin, size.height + margin * 2);
  wall(0, -margin, size.width, margin);
  wall(0, size.height, size.width, margin);

  // Passagem escura do lado de fora de cada porta lateral.
  for (const { area } of room.doors) {
    const y = area.y * TILE_SIZE;
    const height = area.h * TILE_SIZE;
    if (area.x === 0) scene.add.rectangle(-margin, y, margin, height, 0x010203).setOrigin(0);
    if ((area.x + area.w) * TILE_SIZE === size.width) {
      scene.add.rectangle(size.width, y, margin, height, 0x010203).setOrigin(0);
    }
  }
}
