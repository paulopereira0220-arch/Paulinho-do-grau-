import Phaser from 'phaser';
import { viewOf } from '../../core/GameCamera';
import { SHOP_TEXTURES } from '../../weapons/swordArt';
import { TEXTURES } from '../placeholderTextures';
import type { ValeTheme } from '../roomData';
import { flicker, frameAt } from '../scenery/ornament';
import type { Wind } from '../scenery/Wind';
import spots from './livingSpots.json';
import { VALE_LAYER, VALE_PROPS, valeFrames, valeLayer, type ValeLayer, type ValeProp } from './valeArt';

/** Quanto cada camada acompanha a câmera, de lado e para cima, e a altura dela na pilha. */
const LAYERS: Record<ValeLayer, { side: number; up: number; depth: number; tint: number }> = {
  far: { side: 0.14, up: 0.1, depth: -28, tint: 0xffffff },
  canopy: { side: 0.24, up: 0.14, depth: -24, tint: 0xffffff },
  mid: { side: 0.4, up: 0.26, depth: -20, tint: 0xb8c0b0 },
  near: { side: 0.72, up: 0.34, depth: -12, tint: 0x5c6458 },
};
/** Onde fica o chão pintado na tela quando a câmera está no chão da sala. */
const GROUND_Y = 272;
/** Folga para peças largas não sumirem antes da hora. */
const MARGIN = 110;

/** `sink`: quanto a pintura mais longe desce, para o rosto dos gigantes caber na tela. */
const LOOKS: Record<ValeTheme, { void: number; fog: number; ray: number; eyes: number; sink: number }> = {
  swamp: { void: 0x040a06, fog: 0x3c8a50, ray: 0x50d078, eyes: 7, sink: 0 },
  waxcave: { void: 0x020401, fog: 0x56683a, ray: 0xffc060, eyes: 6, sink: 0 },
  titans: { void: 0x040a05, fog: 0x86a468, ray: 0xeaffc4, eyes: 4, sink: 62 },
};

interface Spot {
  layer: string;
  kind: string;
  x: number;
  y: number;
  variant: number;
  length: number;
}
interface Piece {
  layer: ValeLayer;
  x: number;
  y: number;
  images: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle)[];
  update: (x: number, y: number, wind: Wind) => void;
}

/** Fundo do Vale do Enxofre: pinturas em camadas, com corpos, velas, janelas, luzes e bichos vivos por cima. */
export class ValeBackdrop {
  private readonly layers: { name: ValeLayer; sprite: Phaser.GameObjects.TileSprite }[];
  private readonly pieces: Piece[] = [];
  private readonly fog: { sprite: Phaser.GameObjects.TileSprite; factor: number; drift: number }[];
  private readonly shade: Phaser.GameObjects.Rectangle;
  private readonly width: number;
  private readonly sink: number;

  constructor(
    private readonly scene: Phaser.Scene,
    theme: ValeTheme,
    /** Rolagem da câmera quando ela encosta no chão da sala. */
    private readonly bottom: number,
  ) {
    const { width, height } = viewOf(scene);
    this.width = width;
    const look = LOOKS[theme];
    this.sink = look.sink;
    this.shade = scene.add.rectangle(0, 0, width, height, look.void).setOrigin(0).setDepth(-30).setScrollFactor(0);
    this.layers = (Object.keys(LAYERS) as ValeLayer[])
      .filter((name) => scene.textures.exists(valeLayer(theme, name)))
      .map((name) => ({
        name,
        sprite: scene.add
          .tileSprite(0, 0, width, VALE_LAYER.height, valeLayer(theme, name))
          .setOrigin(0)
          .setDepth(LAYERS[name].depth)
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
    (spots[theme] as Spot[]).forEach((spot, i) => this.addSpot(spot, i, look.ray));
    for (let i = 0; i < look.eyes; i++) this.addEyes(i);
  }

  update(scrollX: number, wind: Wind, scrollY: number): void {
    const up = scrollY - this.bottom;
    const top = (layer: ValeLayer) =>
      GROUND_Y - VALE_LAYER.ground - Math.round(up * LAYERS[layer].up) + (layer === 'far' ? this.sink : 0);
    for (const { name, sprite } of this.layers) {
      // A copa das árvores anda um pouquinho com o vento.
      const sway = name === 'canopy' ? wind.sway(200, 1.2) * 4 : 0;
      sprite.tilePositionX = Math.round(scrollX * LAYERS[name].side + sway);
      sprite.y = top(name);
    }
    for (const { sprite, factor, drift } of this.fog)
      sprite.tilePositionX = Math.round(scrollX * factor + wind.seconds * drift);
    for (const piece of this.pieces) {
      const travel = piece.x - Math.round(scrollX * LAYERS[piece.layer].side) + MARGIN;
      const x = Phaser.Math.Wrap(travel, 0, VALE_LAYER.width) - MARGIN;
      const visible = x < this.width + MARGIN;
      for (const image of piece.images) image.setVisible(visible);
      if (visible) piece.update(x, top(piece.layer) + piece.y, wind);
    }
  }

  destroy(): void {
    this.shade.destroy();
    for (const { sprite } of [...this.layers, ...this.fog]) sprite.destroy();
    for (const { images } of this.pieces) for (const image of images) image.destroy();
  }

  private sprite(name: ValeProp, frame: number, layer: ValeLayer): Phaser.GameObjects.Image {
    return this.scene.add
      .image(0, 0, VALE_PROPS, `${name}-${frame % valeFrames(name)}`)
      .setScrollFactor(0)
      .setDepth(LAYERS[layer].depth + 0.2)
      .setTint(LAYERS[layer].tint);
  }

  private glow(tint: number, scale: number, layer: ValeLayer): Phaser.GameObjects.Image {
    return this.scene.add
      .image(0, 0, TEXTURES.glow)
      .setScrollFactor(0)
      .setTint(tint)
      .setScale(scale)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(LAYERS[layer].depth + 0.3);
  }

  private addSpot({ layer: where, kind, x, y, variant, length }: Spot, index: number, ray: number): void {
    const layer = where as ValeLayer;
    const seed = (index * 0.618) % 1;
    const add = (images: Piece['images'], update: Piece['update']) => this.pieces.push({ layer, x, y, images, update });
    switch (kind) {
      case 'body':
      case 'carcass':
      case 'guts':
      case 'fern': {
        const body = this.sprite(kind, variant + index, layer).setOrigin(0.5, 0);
        const force = kind === 'fern' ? 4 : 7;
        add([body], (px, py, wind) => {
          const slow = Math.sin(wind.seconds * (0.7 + seed * 0.5) + seed * 20) * 2.5;
          body.setPosition(px, py).setAngle(slow + wind.sway(x, 1.4) * force);
        });
        return;
      }
      case 'lamp': {
        const lamp = this.sprite('lamp', 0, layer).setOrigin(0.5, 0).clearTint();
        const light = this.glow(0x30e0f0, 2.6, layer);
        add([lamp, light], (px, py, wind) => {
          const angle = Math.sin(wind.seconds * 1.3 + seed * 20) * 5 + wind.sway(x, 1.4) * 12;
          const turn = Phaser.Math.DegToRad(angle);
          lamp.setPosition(px, py).setAngle(angle);
          light.setPosition(px - Math.sin(turn) * 20, py + Math.cos(turn) * 20);
          light.setAlpha(0.55 + flicker(wind.seconds, seed) * 0.08);
        });
        return;
      }
      case 'window': {
        const light = this.glow(0xff8a20, 3.4, layer);
        // Numa das janelas, a sombra do açougueiro trabalhando.
        const shadow = variant === 1 ? this.sprite('window', 0, layer).setOrigin(0.5, 1) : null;
        add(shadow ? [light, shadow] : [light], (px, py, { seconds }) => {
          light.setPosition(px, py - 26).setAlpha(0.5 + flicker(seconds * 0.6, seed) * 0.1);
          shadow?.setPosition(px, py).setFrame(`window-${frameAt(seconds * 9, 10)}`);
        });
        return;
      }
      case 'flame': {
        const flame = this.sprite('flame', 0, layer).setOrigin(0.5, 1).clearTint();
        const light = index % 3 === 0 ? this.glow(0xffa030, 1.3, layer) : null;
        add(light ? [flame, light] : [flame], (px, py, { seconds }) => {
          flame.setPosition(px, py + 1).setFrame(`flame-${frameAt(seconds * 9 + seed * 40, 5)}`);
          light?.setPosition(px, py - 4).setAlpha(0.3 + flicker(seconds, seed) * 0.1);
        });
        return;
      }
      case 'impaled':
      case 'tentacle': {
        const body = this.sprite(kind, 0, layer)
          .setOrigin(0.5, 1)
          .setFlipX(index % 2 === 0);
        const count = valeFrames(kind);
        add([body], (px, py, { seconds }) => {
          // O empalado treme aos trancos; o tentáculo não para.
          const shaking = kind === 'tentacle' || Math.sin(seconds * 0.9 + seed * 20) > 0.1;
          body.setPosition(px, py).setFrame(`${kind}-${shaking ? frameAt(seconds * 8 + seed * 20, count) : 0}`);
        });
        return;
      }
      case 'glint': {
        const shine = this.sprite('glint', 0, layer).clearTint();
        add([shine], (px, py, { seconds }) => {
          const beat = Math.floor(seconds * 5 + seed * 40) % 14;
          shine.setPosition(px, py).setFrame(`glint-${beat < 4 ? beat : beat < 7 ? 6 - beat : 0}`);
          shine.setAlpha(beat < 7 ? 0.8 : 0);
        });
        return;
      }
      case 'ray': {
        const beam = this.sprite('ray', index, layer).setOrigin(0.5, 0.05).setTint(ray).setScale(1.25, 1);
        beam.setBlendMode(Phaser.BlendModes.ADD);
        add([beam], (px, py, { seconds }) => {
          beam.setPosition(px, py - 20).setAngle((seed - 0.5) * 24 + Math.sin(seconds * 0.2 + seed * 9) * 3);
          beam.setAlpha(0.34 + Math.sin(seconds * 0.6 + seed * 20) * 0.16);
        });
        return;
      }
      case 'bead': {
        // Gota gorda que desce pelo sangue dos gigantes.
        const drop = this.scene.add.rectangle(0, 0, 2, 5, 0xe8402c).setScrollFactor(0);
        drop.setDepth(LAYERS[layer].depth + 0.2);
        add([drop], (px, py, { seconds }) => {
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
  private addEyes(index: number): void {
    const seed = (index * 0.618 + 0.2) % 1;
    const pair = this.scene.add
      .image(0, 0, SHOP_TEXTURES.living, 'eyes-0')
      .setScrollFactor(0)
      .setDepth(LAYERS.mid.depth - 0.5);
    this.pieces.push({
      layer: 'mid',
      x: (index * 397 + 130) % VALE_LAYER.width,
      y: VALE_LAYER.ground - 30 - ((index * 53) % 120),
      images: [pair],
      update: (x, y, { seconds }) => {
        const beat = (seconds * 0.8 + seed * 13) % 3.4;
        const awake = Math.sin(seconds * 0.33 + seed * 21) > -0.2;
        pair
          .setPosition(x + Math.round(Math.sin(seconds * 0.6 + seed * 9) * 2), y)
          .setVisible(awake)
          .setFrame(`eyes-${beat < 0.08 ? 2 : beat < 0.16 ? 1 : 0}`);
      },
    });
  }
}
