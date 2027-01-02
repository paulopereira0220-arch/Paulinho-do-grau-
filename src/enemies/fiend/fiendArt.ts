import type Phaser from 'phaser';
import { PixelCanvas } from '../../art/PixelCanvas';
import type { FiendKind } from '../../data';
import { bodyPart, type BodyPart } from '../../effects/bodyPart';
import { VICTIM_PARTS, type VictimPart } from '../sprites/victimParts';
import bat from './images/bat.json';
import batSheet from './images/bat.webp';
import bones from './images/bones.json';
import bonesSheet from './images/bones.webp';
import butcher from './images/butcher.json';
import butcherSheet from './images/butcher.webp';
import hound from './images/hound.json';
import houndSheet from './images/hound.webp';
import minotaur from './images/minotaur.json';
import minotaurSheet from './images/minotaur.webp';
import werewolf from './images/werewolf.json';
import werewolfSheet from './images/werewolf.webp';
import worm from './images/worm.json';
import wormSheet from './images/worm.webp';

// Monstros do Vale do Enxofre, pintados por nós a partir da ideia das imagens do dono.
// Cada folha tem todos os quadros, na ordem do JSON: nome da animação -> [primeiro quadro, quantos].
// Os do Vômito do Belzebu são os GIFs do dono, pixel por pixel: não repintar. Na folha deles os quadros vão
// recortados (`cells`), e cada animação é a lista dos recortes que usa.

/** Esquerda, topo, direita e base, em pontos do quadro. */
type Box = readonly [number, number, number, number];
interface FiendArt {
  url: string;
  atlas: {
    width: number;
    height: number;
    columns: number;
    originX: number;
    originY: number;
    anims: Record<string, number[]>;
    /** Lugar na folha (x, y, largura, altura) e lugar dentro do quadro inteiro (esquerda, topo). */
    cells?: number[][];
  };
  /** Onde cortar o primeiro quadro em pedaços, para o agarrão e a morte. O que sobra é o tronco. */
  cuts: Partial<Record<VictimPart, Box | readonly Box[]>>;
  hip: { x: number; y: number };
  barsHeight: number;
  /** Tamanho na sala. Sem isto, um pixel do desenho é um pixel do jogo. */
  scale?: number;
  /** Morte desenhada de quem voa: linha do chão no quadro, e em que quadros o corpo cai até ela. */
  plunge?: { ground: number; from: number; to: number };
  /** Cor da luz por trás do corpo, para um bicho preto não sumir no escuro. O desenho em si não muda. */
  backlight?: number;
}

export const FIEND_ART: Record<FiendKind, FiendArt> = {
  butcher: {
    url: butcherSheet,
    atlas: butcher,
    cuts: {
      held: [20, 86, 74, 139],
      head: [92, 30, 116, 84],
      legBack: [68, 114, 92, 139],
      legFront: [100, 88, 120, 139],
    },
    hip: { x: 90, y: 88 },
    barsHeight: 112,
  },
  hound: {
    url: houndSheet,
    atlas: hound,
    cuts: {
      held: [16, 48, 50, 72],
      head: [126, 42, 160, 117],
      legBack: [44, 88, 78, 117],
      legFront: [84, 84, 125, 117],
    },
    hip: { x: 92, y: 66 },
    barsHeight: 90,
  },
  bones: {
    url: bonesSheet,
    atlas: bones,
    cuts: {
      held: [56, 40, 99, 109],
      head: [118, 98, 133, 116],
      legBack: [38, 102, 62, 139],
      legFront: [134, 102, 155, 139],
    },
    hip: { x: 96, y: 112 },
    barsHeight: 106,
  },
  worm: {
    url: wormSheet,
    atlas: worm,
    cuts: {
      held: [58, 90, 78, 106],
      head: [93, 24, 145, 70],
      legBack: [44, 116, 74, 140],
      legFront: [110, 82, 145, 102],
    },
    hip: { x: 92, y: 118 },
    barsHeight: 124,
  },
  // GIFs do dono: references/lobisomem-*.gif.
  werewolf: {
    url: werewolfSheet,
    atlas: werewolf,
    cuts: {
      held: [103, 104, 122, 126],
      head: [88, 80, 110, 111],
      legBack: [36, 127, 74, 153],
      legFront: [75, 127, 110, 153],
    },
    hip: { x: 76, y: 116 },
    barsHeight: 92,
    backlight: 0xb0584a,
  },
  // GIFs do dono: references/morcego-*.gif. No agarrão, as asas saem junto com as pernas.
  bat: {
    url: batSheet,
    atlas: bat,
    cuts: {
      held: [82, 82, 158, 186],
      head: [195, 80, 222, 121],
      legBack: [159, 150, 194, 186],
      legFront: [195, 110, 257, 186],
    },
    hip: { x: 175, y: 128 },
    barsHeight: 90,
    scale: 0.75,
    plunge: { ground: 240, from: 11, to: 25 },
    backlight: 0xb0584a,
  },
  // GIFs do dono: references/minotauro-*.gif. O andar move só as pernas do próprio desenho.
  minotaur: {
    url: minotaurSheet,
    atlas: minotaur,
    cuts: {
      // A lâmina do machado, que se solta do cabo.
      held: [
        [228, 126, 268, 202],
        [206, 203, 268, 233],
      ],
      head: [146, 126, 201, 182],
      legBack: [127, 238, 192, 300],
      legFront: [193, 229, 242, 308],
    },
    hip: { x: 172, y: 214 },
    barsHeight: 100,
    scale: 0.5,
    backlight: 0x8a5a78,
  },
};

/** Valor de Phaser.Textures.FilterMode.LINEAR. Importar o Phaser aqui quebraria os testes, que rodam sem navegador. */
const SMOOTH = 0;
const images = new Map<FiendKind, HTMLImageElement>();
const victims = new Map<FiendKind, BodyPart[]>();

export async function loadFiendArt(): Promise<void> {
  await Promise.all(
    (Object.keys(FIEND_ART) as FiendKind[]).map(async (kind) => {
      const image = new Image();
      image.src = FIEND_ART[kind].url;
      await image.decode();
      images.set(kind, image);
    }),
  );
}

export const fiendScale = (kind: FiendKind): number => FIEND_ART[kind].scale ?? 1;
export const fiendTexture = (kind: FiendKind): string => `fiend-${kind}`;

export const hasAnimation = (kind: FiendKind, name: string): boolean => name in FIEND_ART[kind].atlas.anims;

/** Quadro da animação `name`. `progress` vai de 0 a 1; acima de 1 ele recomeça. */
export function fiendFrame(kind: FiendKind, name: string, progress: number): string {
  const count = fiendFrames(kind, name);
  return `${name}-${Math.floor(progress * count + 1e-6) % count}`;
}
export function fiendFrames(kind: FiendKind, name: string): number {
  const { anims, cells } = FIEND_ART[kind].atlas;
  return cells ? anims[name]!.length : anims[name]![1]!;
}

export function createFiendTexture(textures: Phaser.Textures.TextureManager, kind: FiendKind): void {
  if (textures.exists(fiendTexture(kind))) return;
  const { atlas, scale } = FIEND_ART[kind];
  const { width, height, columns, anims, cells } = atlas;
  const texture = textures.addImage(fiendTexture(kind), images.get(kind)!)!;
  // Reduzido, o desenho perderia linhas inteiras de pixels; assim eles só se misturam com os vizinhos.
  if (scale) texture.setFilter(SMOOTH);
  if (cells) {
    for (const [name, list] of Object.entries(anims))
      list.forEach((index, i) => {
        const [x, y, w, h, left, top] = cells[index] as [number, number, number, number, number, number];
        texture.add(`${name}-${i}`, 0, x, y, w, h)!.setTrim(width, height, left, top, w, h);
      });
    return;
  }
  for (const [name, [start, count]] of Object.entries(anims)) {
    for (let i = 0; i < count!; i++) {
      const at = start! + i;
      texture.add(`${name}-${i}`, 0, (at % columns) * width, Math.floor(at / columns) * height, width, height);
    }
  }
}

const isOne = (cut: Box | readonly Box[]): cut is Box => typeof cut[0] === 'number';
const inside = (cut: Box | readonly Box[] | undefined, x: number, y: number): boolean =>
  cut !== undefined &&
  (isOne(cut) ? [cut] : cut).some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom);

/** O primeiro quadro cortado em pedaços. */
export function fiendParts(kind: FiendKind): BodyPart[] {
  let parts = victims.get(kind);
  if (!parts) {
    const { cuts, atlas } = FIEND_ART[kind];
    const { width, height, cells } = atlas;
    const [x, y, w, h, left, top] = cells?.[atlas.anims.idle![0]!] ?? [0, 0, width, height, 0, 0];
    const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
    context.drawImage(images.get(kind)!, x!, y!, w!, h!, left!, top!, w!, h!);
    const pixels = new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
    const pieces = new Map(VICTIM_PARTS.map((name) => [name, new PixelCanvas(width, height)]));
    pixels.forEach((value, i) => {
      const name = VICTIM_PARTS.find((part) => inside(cuts[part], i % width, Math.floor(i / width))) ?? 'torso';
      pieces.get(name)!.data[i] = value;
    });
    parts = [...pieces].map(([name, canvas]) => bodyPart(name, canvas));
    victims.set(kind, parts);
  }
  return parts;
}
