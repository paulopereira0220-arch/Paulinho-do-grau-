import { random } from '../../art/noise';
import { sceneryConfig } from '../../data';
import { isSolid, TILE_SIZE, type RoomData } from '../roomData';
import valeAtlas from '../vale/propsAtlas.json';
import infernoAtlas from '../inferno/propsAtlas.json';
import vomitAtlas from '../vomit/propsAtlas.json';
import atlas from './livingAtlas.json';

export type AmbienceKind = keyof (typeof sceneryConfig.ambience)['crypt'];

export interface AmbienceSpot {
  kind: AmbienceKind;
  /** Ponto em que a peça se apoia: o chão, o teto ou o prego da parede. */
  x: number;
  y: number;
  /** Chão logo abaixo (para gotas e aranhas). */
  floor: number;
  /** Número fixo de 0 a 1, para cada peça ter o seu ritmo. */
  seed: number;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

type Hold = 'floor' | 'ceiling' | 'wall' | 'water';
interface Shape {
  hold: Hold;
  width: number;
  height: number;
  /** Peça na parede: altura do chão até o ponto de apoio, que fica no alto dela. */
  up?: number;
}

const size = ({ w, h }: { w: number; h: number }) => ({ width: w, height: h });

/** As maiores primeiro: as pequenas cabem no que sobra. */
const SHAPES: Partial<Record<AmbienceKind, Shape>> = {
  ribs: { hold: 'floor', ...size(infernoAtlas.ribs) },
  flayed: { hold: 'floor', ...size(infernoAtlas.flayed) },
  spikeCage: { hold: 'ceiling', ...size(infernoAtlas.hcage) },
  meatHook: { hold: 'ceiling', ...size(infernoAtlas.meathook) },
  brazier: { hold: 'floor', ...size(infernoAtlas.brazier) },
  crystal: { hold: 'floor', ...size(infernoAtlas.crystal) },
  geyser: { hold: 'floor', ...size(infernoAtlas.geyser) },
  soul: { hold: 'floor', ...size(infernoAtlas.soul) },
  chandelier: { hold: 'ceiling', ...size(atlas.chandelier) },
  cage: { hold: 'ceiling', ...size(atlas.cage) },
  hanged: { hold: 'ceiling', ...size(atlas.hanged) },
  lantern: { hold: 'floor', ...size(atlas.post) },
  banner: { hold: 'ceiling', ...size(atlas.banner) },
  bannerBlue: { hold: 'ceiling', ...size(atlas.bannerBlue) },
  tollBell: { hold: 'ceiling', ...size(vomitAtlas.bell) },
  crucified: { hold: 'floor', ...size(vomitAtlas.crucified) },
  idol: { hold: 'floor', ...size(vomitAtlas.idol) },
  spiked: { hold: 'floor', ...size(vomitAtlas.spiked) },
  torchRed: { hold: 'floor', ...size(vomitAtlas.torchred) },
  candelabra: { hold: 'floor', ...size(vomitAtlas.candelabra) },
  roses: { hold: 'ceiling', ...size(vomitAtlas.roses) },
  berries: { hold: 'floor', ...size(vomitAtlas.berries) },
  maggots: { hold: 'floor', ...size(vomitAtlas.maggots) },
  corpse: { hold: 'ceiling', ...size(valeAtlas.body) },
  impaled: { hold: 'floor', ...size(valeAtlas.impaled) },
  guts: { hold: 'ceiling', ...size(valeAtlas.guts) },
  tentacle: { hold: 'floor', ...size(valeAtlas.tentacle) },
  gore: { hold: 'floor', ...size(valeAtlas.gore) },
  waxskull: { hold: 'floor', ...size(valeAtlas.waxskull) },
  skullpile: { hold: 'floor', ...size(valeAtlas.skullpile) },
  eyestalk: { hold: 'floor', ...size(valeAtlas.eyestalk) },
  mushroom: { hold: 'floor', ...size(valeAtlas.mushroom) },
  torch: { hold: 'wall', ...size(atlas.torch), up: 86 },
  torchBlue: { hold: 'wall', ...size(atlas.torchBlue), up: 86 },
  chain: { hold: 'ceiling', ...size(atlas.chain) },
  candles: { hold: 'floor', ...size(atlas.candles) },
  deadHand: { hold: 'floor', ...size(atlas.deadHand) },
  rat: { hold: 'floor', ...size(atlas.rat) },
  bubble: { hold: 'floor', ...size(atlas.bubble) },
  spider: { hold: 'ceiling', width: 24, height: 60 },
  drip: { hold: 'ceiling', width: 10, height: 20 },
  ghost: { hold: 'wall', ...size(atlas.ghost), up: 84 },
  bat: { hold: 'wall', ...size(atlas.bat), up: 124 },
  eyes: { hold: 'wall', ...size(atlas.eyes), up: 46 },
  swarm: { hold: 'wall', width: 40, height: 30, up: 84 },
};

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Escolhe onde cada enfeite fica. A mesma sala sempre fica igual, e nada cobre portas nem objetos de uso. */
export function planAmbience(room: RoomData): AmbienceSpot[] {
  const wanted = sceneryConfig.ambience[room.theme];
  const next = random([...room.id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 2147483646);
  const columns = room.tiles[0]!.length;
  const rows = room.tiles.length;
  const open = (x: number, y: number) => room.tiles[y]?.[x] === '.';
  const wet = (x: number, y: number) => room.tiles[y]?.[x] === '~';
  const taken: Box[] = [
    ...room.doors.map(({ area }) => around(area.x, area.y, area.w, area.h, 1)),
    ...room.props.map(({ kind, x, y }) =>
      kind === 'fountain' || kind === 'throne' ? around(x - 9, y - 14, 19, 15, 1) : around(x - 1, y - 3, 3, 4, 1),
    ),
  ];

  const places: Record<Hold, { x: number; y: number; floor: number }[]> = {
    floor: [],
    ceiling: [],
    wall: [],
    water: [],
  };
  for (let x = 1; x < columns - 1; x++) {
    for (let y = 0; y < rows; y++) {
      if (!open(x, y) || open(x, y - 1)) continue;
      // Uma coluna de ar inteira, do teto até o chão. Ao ar livre o teto é o céu.
      let end = y;
      while (open(x, end)) end++;
      const at = (x + 0.5) * TILE_SIZE;
      if (wet(x, end)) places.water.push({ x: at, y: (end + 1) * TILE_SIZE, floor: (end + 1) * TILE_SIZE });
      if (isSolid(room, x, end)) {
        places.floor.push({ x: at, y: end * TILE_SIZE, floor: end * TILE_SIZE });
        places.wall.push({ x: at, y: end * TILE_SIZE, floor: end * TILE_SIZE });
        if (isSolid(room, x, y - 1) && ((room.theme !== 'graveyard' && room.theme !== 'terrace') || y > 2))
          places.ceiling.push({ x: at, y: y * TILE_SIZE, floor: end * TILE_SIZE });
      }
      y = end;
    }
  }

  const clear = (box: Box) => {
    for (let y = Math.floor(box.top / TILE_SIZE); y * TILE_SIZE < box.bottom; y++)
      for (let x = Math.floor(box.left / TILE_SIZE); x * TILE_SIZE < box.right; x++)
        if (!open(x, y) && !wet(x, y)) return false;
    return !taken.some((other) => overlaps(box, other));
  };

  const spots: AmbienceSpot[] = [];
  for (const [name, shape] of Object.entries(SHAPES)) {
    const kind = name as AmbienceKind;
    if (wanted[kind] === 0) continue;
    const same: AmbienceSpot[] = [];
    // Onde há poça, é nela que borbulha.
    const hold = kind === 'bubble' && places.water.length > 0 ? 'water' : shape.hold;
    const choices = places[hold].map((place) => ({ place, order: next() })).sort((a, b) => a.order - b.order);
    for (const { place } of choices) {
      const top = shape.hold === 'ceiling' ? place.y : place.y - (shape.up ?? shape.height);
      const box = {
        left: place.x - shape.width / 2,
        right: place.x + shape.width / 2,
        top,
        bottom: top + shape.height,
      };
      if (same.some(({ x, floor }) => Math.hypot(x - place.x, floor - place.floor) < wanted[kind])) continue;
      if (!clear(box)) continue;
      taken.push(box);
      const y = shape.hold === 'floor' ? place.y : top;
      same.push({ kind, x: place.x, y, floor: place.floor, seed: next() });
    }
    spots.push(...same);
  }
  return spots;
}

function around(x: number, y: number, w: number, h: number, margin: number): Box {
  return {
    left: (x - margin) * TILE_SIZE,
    top: (y - margin) * TILE_SIZE,
    right: (x + w + margin) * TILE_SIZE,
    bottom: (y + h + margin) * TILE_SIZE,
  };
}
