import Phaser from 'phaser';
import { viewOf } from '../../core/GameCamera';
import { SHOP_TEXTURES } from '../../weapons/swordArt';
import { TEXTURES } from '../placeholderTextures';
import { flicker, frameAt } from '../scenery/ornament';
import type { Wind } from '../scenery/Wind';
import { VALE_PROPS, valeFrames, type ValeProp } from '../vale/valeArt';
import { snap } from '../../core/pixelSnap';

/** Cada pintura tem 1024 x 448 pontos e se repete de lado. `ground` é a linha do chão pintado. */
export const PAINTED = { width: 1024, height: 448, ground: 392 } as const;
/** Onde fica o chão pintado na tela quando a câmera está no chão da sala. */
const GROUND_Y = 272;
/** Folga para peças largas não sumirem antes da hora. */
const MARGIN = 110;

/** Quanto a camada acompanha a câmera, de lado e para cima, e a altura dela na pilha. */
export interface LayerMove {
  side: number;
  up: number;
  depth: number;
  /** Cor das peças presas a ela. */
  tint: number;
  /** Quanto a pintura desce. */
  sink?: number;
  /** Pontos por segundo que ela anda sozinha, como as nuvens. */
  drift?: number;
  /** Quanto balança com o vento. */
  sway?: number;
  /** Pontos por segundo que a pintura escorre para baixo, como a lava. Só para desenho que se repete na altura. */
  fall?: number;
}
export interface Spot {
  layer: string;
  kind: string;
  x: number;
  y: number;
  variant: number;
  length: number;
}
export type Drawn = Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
type Draw = (x: number, y: number, wind: Wind) => void;
interface Piece {
  layer: string;
  x: number;
  y: number;
  images: Drawn[];
  update: Draw;
}
interface Look {
  void: number;
  fog: number;
  eyes: number;
  /** Camada na frente da qual os olhos aparecem. */
  eyesOn: string;
}

/** Fundo pintado em camadas, com peças vivas presas a cada uma. Cada mundo acrescenta as suas em `addSpot`. */
export abstract class PaintedBackdrop {
  protected readonly width: number;
  protected readonly height: number;
  private readonly sheets: { name: string; sprite: Phaser.GameObjects.TileSprite }[];
  private readonly pieces: Piece[] = [];
  private readonly fog: { sprite: Phaser.GameObjects.TileSprite; factor: number; drift: number }[];
  private readonly shade: Phaser.GameObjects.Rectangle;

  constructor(
    protected readonly scene: Phaser.Scene,
    private readonly moves: Readonly<Record<string, LayerMove>>,
    look: Look,
    textureOf: (layer: string) => string,
    /** Rolagem da câmera quando ela encosta no chão da sala. */
    private readonly bottom: number,
  ) {
    const { width, height } = viewOf(scene);
    this.width = width;
    this.height = height;
    this.shade = scene.add.rectangle(0, 0, width, height, look.void).setOrigin(0).setDepth(-30).setScrollFactor(0);
    this.sheets = Object.keys(moves)
      .filter((name) => scene.textures.exists(textureOf(name)))
      .map((name) => ({
        name,
        sprite: scene.add
          .tileSprite(0, 0, width, PAINTED.height, textureOf(name))
          .setOrigin(0)
          .setDepth(moves[name]!.depth)
          .setScrollFactor(0),
      }));
    this.fog = [
      { factor: 0.3, drift: 8, y: 150, alpha: 0.2, depth: -22 },
      { factor: 0.6, drift: 17, y: 205, alpha: 0.24, depth: -14 },
    ].map(({ factor, drift, y, alpha, depth }) => ({
      factor,
      drift,
      sprite: scene.add
        .tileSprite(0, y, width, 128, TEXTURES.fog)
        .setOrigin(0)
        .setDepth(depth)
        .setScrollFactor(0)
        .setAlpha(alpha)
        .setTint(look.fog),
    }));
    for (let i = 0; i < look.eyes; i++) this.addEyes(i, look.eyesOn);
  }

  update(scrollX: number, wind: Wind, scrollY: number): void {
    const up = scrollY - this.bottom;
    const top = ({ up: rise, sink = 0 }: LayerMove) => GROUND_Y - PAINTED.ground - snap(up * rise) + sink;
    for (const { name, sprite } of this.sheets) {
      const move = this.moves[name]!;
      const alone = (move.drift ?? 0) * wind.seconds + (move.sway ?? 0) * wind.sway(200, 1.2);
      sprite.tilePositionX = snap(scrollX * move.side + alone);
      if (move.fall) sprite.tilePositionY = -snap(wind.seconds * move.fall);
      sprite.y = top(move);
    }
    for (const { sprite, factor, drift } of this.fog)
      sprite.tilePositionX = snap(scrollX * factor + wind.seconds * drift);
    for (const piece of this.pieces) {
      const move = this.moves[piece.layer]!;
      const travel = piece.x - snap(scrollX * move.side) + MARGIN;
      const x = Phaser.Math.Wrap(travel, 0, PAINTED.width) - MARGIN;
      const visible = x < this.width + MARGIN;
      for (const image of piece.images) image.setVisible(visible);
      if (visible) piece.update(x, top(move) + piece.y, wind);
    }
  }

  destroy(): void {
    this.shade.destroy();
    for (const { sprite } of [...this.sheets, ...this.fog]) sprite.destroy();
    for (const { images } of this.pieces) for (const image of images) image.destroy();
  }

  protected attach({ layer, x, y }: Pick<Spot, 'layer' | 'x' | 'y'>, images: Drawn[], update: Draw): void {
    this.pieces.push({ layer, x, y, images, update });
  }

  protected sheet(name: string): Phaser.GameObjects.TileSprite | undefined {
    return this.sheets.find((sheet) => sheet.name === name)?.sprite;
  }

  protected piece(texture: string, frame: string, layer: string): Phaser.GameObjects.Image {
    const { depth, tint } = this.moves[layer]!;
    return this.scene.add
      .image(0, 0, texture, frame)
      .setScrollFactor(0)
      .setDepth(depth + 0.2)
      .setTint(tint);
  }

  protected glow(tint: number, scale: number, layer: string): Phaser.GameObjects.Image {
    return this.scene.add
      .image(0, 0, TEXTURES.glow)
      .setScrollFactor(0)
      .setTint(tint)
      .setScale(scale)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(this.moves[layer]!.depth + 0.3);
  }

  protected sprite(name: ValeProp, frame: number, layer: string): Phaser.GameObjects.Image {
    return this.piece(VALE_PROPS, `${name}-${frame % valeFrames(name)}`, layer);
  }

  /** Peças que servem em qualquer mundo: corpos, tripas, velas e gotas de sangue. */
  protected addSpot(spot: Spot, index: number): void {
    const { layer, kind, x, variant, length } = spot;
    const seed = (index * 0.618) % 1;
    switch (kind) {
      case 'body':
      case 'carcass':
      case 'guts':
      case 'fern': {
        const body = this.sprite(kind, variant + index, layer).setOrigin(0.5, 0);
        const force = kind === 'fern' ? 4 : 7;
        this.attach(spot, [body], (px, py, wind) => {
          const slow = Math.sin(wind.seconds * (0.7 + seed * 0.5) + seed * 20) * 2.5;
          body.setPosition(px, py).setAngle(slow + wind.sway(x, 1.4) * force);
        });
        return;
      }
      case 'flame': {
        const flame = this.sprite('flame', 0, layer).setOrigin(0.5, 1).clearTint();
        const light = index % 3 === 0 ? this.glow(0xffa030, 1.3, layer) : null;
        this.attach(spot, light ? [flame, light] : [flame], (px, py, { seconds }) => {
          flame.setPosition(px, py + 1).setFrame(`flame-${frameAt(seconds * 9 + seed * 40, 5)}`);
          light?.setPosition(px, py - 4).setAlpha(0.3 + flicker(seconds, seed) * 0.1);
        });
        return;
      }
      case 'bead': {
        // Gota gorda que desce pelo sangue das estátuas.
        const drop = this.scene.add.rectangle(0, 0, 2, 5, 0xe8402c).setScrollFactor(0);
        drop.setDepth(this.moves[layer]!.depth + 0.2);
        this.attach(spot, [drop], (px, py, { seconds }) => {
          const fall = (seconds * 0.45 + seed) % 1;
          drop.setPosition(px, py + fall * fall * length).setAlpha(1 - fall * 0.5);
        });
        return;
      }
      default:
        throw new Error(`Peça de cenário desconhecida: ${kind}`);
    }
  }

  /** Alguém espia do escuro. */
  private addEyes(index: number, layer: string): void {
    const seed = (index * 0.618 + 0.2) % 1;
    const pair = this.scene.add
      .image(0, 0, SHOP_TEXTURES.living, 'eyes-0')
      .setScrollFactor(0)
      .setDepth(this.moves[layer]!.depth - 0.5);
    const place = { layer, x: (index * 397 + 130) % PAINTED.width, y: PAINTED.ground - 30 - ((index * 53) % 120) };
    this.attach(place, [pair], (x, y, { seconds }) => {
      const beat = (seconds * 0.8 + seed * 13) % 3.4;
      const awake = Math.sin(seconds * 0.33 + seed * 21) > -0.2;
      pair
        .setPosition(x + Math.round(Math.sin(seconds * 0.6 + seed * 9) * 2), y)
        .setVisible(awake)
        .setFrame(`eyes-${beat < 0.08 ? 2 : beat < 0.16 ? 1 : 0}`);
    });
  }
}
