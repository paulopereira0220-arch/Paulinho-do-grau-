import type Phaser from 'phaser';
import { sceneryConfig } from '../data';
import { viewOf } from '../core/GameCamera';
import { random } from '../art/noise';
import { GIANT_FRAME, GIANTS, MIDDLE_GROUND } from './graveyardArt';
import { TEXTURES } from './placeholderTextures';
import { swayFrame, TREE_FRAME, TREE_KINDS, TREE_SWAYS, WISP_FRAME, WISP_FRAMES } from './scenery/livingArt';
import type { Wind } from './scenery/Wind';
import { snap } from '../core/pixelSnap';

const FOG_Y = 196;
const FOG_HEIGHT = 128;
/** Largura das imagens de fundo: o que é preso a elas se repete junto. */
const LAYER_WIDTH = 1024;
const FAR = 0.12;
const MIDDLE = 0.35;
const NEAR = 0.62;
const TREES_FACTOR = 0.28;
const TREE_SPACING = 372;
const TREE_COUNT = 5;
const GIANT_SPACING = 1120;
const GIANT_COUNT = 3;

const wrap = (value: number, size: number): number => ((value % size) + size) % size;

/** Janelas do mosteiro em paintFar: posição e tamanho. */
const WINDOWS = [292, 308, 338, 352] as const;
const BELL = { x: 381, y: 76 } as const;

/** Fundo em camadas que andam em velocidades diferentes, com vento, névoa, luzes e fogos-fátuos. */
export class Backdrop {
  private readonly giants: Phaser.GameObjects.Image[];
  private readonly layers: { sprite: Phaser.GameObjects.TileSprite; factor: number; drift: number }[];
  private readonly trees: Phaser.GameObjects.Image[];
  private readonly windows: Phaser.GameObjects.Rectangle[];
  private readonly bell: Phaser.GameObjects.Image;
  private readonly wisps: { image: Phaser.GameObjects.Image; x: number; y: number; phase: number }[];

  constructor(scene: Phaser.Scene) {
    const { width, height } = viewOf(scene);
    const layer = (key: string, factor: number, depth: number, drift = 0, y = 0, tall = height, alpha = 1) => ({
      factor,
      drift,
      sprite: scene.add.tileSprite(0, y, width, tall, key).setOrigin(0).setDepth(depth).setAlpha(alpha),
    });
    this.layers = [
      layer(TEXTURES.sky, 0.03, -30, 2, 0, 360),
      layer(TEXTURES.clouds, 0.06, -27, 7, -20, 256, 0.5),
      layer(TEXTURES.far, FAR, -25),
      layer(TEXTURES.fog, 0.2, -23, 5, FOG_Y - 50, FOG_HEIGHT, 0.5),
      layer(TEXTURES.fog, 0.34, -19, 9, FOG_Y - 18, FOG_HEIGHT, 0.34),
      layer(TEXTURES.middle, MIDDLE, -16),
      layer(TEXTURES.fog, 0.7, -12, 16, FOG_Y + 30, FOG_HEIGHT, 0.34),
      // Névoa rala que passa na frente do personagem, rente ao chão.
      layer(TEXTURES.fog, 1.15, 40, 26, FOG_Y - 2, FOG_HEIGHT, 0.05),
    ];
    const plant = (
      count: number,
      key: string,
      frame: typeof TREE_FRAME | typeof GIANT_FRAME,
      y: number,
      depth: number,
    ) =>
      Array.from({ length: count }, () =>
        scene.add
          .image(0, y, key)
          .setOrigin(frame.originX / frame.width, frame.originY / frame.height)
          .setDepth(depth),
      );
    // As árvores da névoa ficam atrás dos túmulos; os troncos enormes, na frente deles.
    this.trees = plant(TREE_COUNT, TEXTURES.tree, TREE_FRAME, MIDDLE_GROUND + 4, -18);
    this.giants = plant(GIANT_COUNT, TEXTURES.giant, GIANT_FRAME, 272, -14);
    this.windows = WINDOWS.map(() => scene.add.rectangle(0, 176, 5, 22, 0xffc873).setOrigin(0).setDepth(-24));
    this.bell = scene.add.image(0, BELL.y, TEXTURES.bell).setOrigin(0.5, 0).setDepth(-24);
    const next = random(61);
    this.wisps = Array.from({ length: sceneryConfig.wisps }, (_, i) => ({
      image: scene.add
        .image(0, 0, TEXTURES.wisp)
        .setOrigin(WISP_FRAME.originX / WISP_FRAME.width, WISP_FRAME.originY / WISP_FRAME.height)
        .setDepth(-17),
      x: ((i + next() * 0.7) / sceneryConfig.wisps) * LAYER_WIDTH,
      y: 204 + next() * 34,
      phase: next() * 6,
    }));
    for (const object of this.objects()) object.setScrollFactor(0);
  }

  update(scrollX: number, wind: Wind): void {
    const time = wind.seconds;
    for (const { sprite, factor, drift } of this.layers) {
      sprite.tilePositionX = snap(scrollX * factor + time * drift);
    }
    this.place(this.trees, TREE_SPACING, TREES_FACTOR, 205, scrollX, (image, slot) =>
      image.setFrame(`${wrap(slot, TREE_KINDS)}-${swayFrame(wind.sway(slot * 90, 1.5), TREE_SWAYS)}`),
    );
    this.place(this.giants, GIANT_SPACING, NEAR, 34, scrollX, (image, slot) => image.setFrame(`${wrap(slot, GIANTS)}`));
    this.windows.forEach((light, i) => {
      // Chama de vela: oscila o tempo todo e às vezes quase apaga.
      const flicker = Math.sin(time * 9 + i * 2) * 0.1 + Math.sin(time * 23 + i * 5) * 0.07;
      const dip = Math.sin(time * 0.7 + i * 1.9) > 0.93 ? 0.4 : 0;
      light.setX(this.anchor(WINDOWS[i]!, FAR, scrollX)).setAlpha(0.5 + flicker - dip);
    });
    // O sino balança por alguns segundos e para.
    const ring = time % sceneryConfig.bellEvery;
    this.bell.setX(this.anchor(BELL.x, FAR, scrollX)).setAngle(Math.sin(ring * 5) * 26 * Math.exp(-ring * 0.7));
    for (const { image, x, y, phase } of this.wisps) {
      const t = time + phase;
      image
        .setPosition(
          this.anchor(x + Math.sin(t * 0.35) * 26, MIDDLE, scrollX),
          snap(y + Math.sin(t * 1.3) * 7 + Math.sin(t * 0.5) * 6),
        )
        .setFrame(`${Math.floor(t * 9) % WISP_FRAMES}`)
        // Cada um aparece e some no seu ritmo.
        .setAlpha(Math.max(0, Math.min(0.85, Math.sin(t * 0.45) * 1.6 + 0.35)));
    }
  }

  destroy(): void {
    for (const object of this.objects()) object.destroy();
  }

  private objects() {
    const sprites = this.layers.map(({ sprite }) => sprite);
    const wisps = this.wisps.map(({ image }) => image);
    return [...sprites, ...this.trees, ...this.giants, ...this.windows, this.bell, ...wisps];
  }

  /** Repete poucas imagens por um caminho sem fim. */
  private place(
    images: readonly Phaser.GameObjects.Image[],
    spacing: number,
    factor: number,
    start: number,
    scrollX: number,
    dress: (image: Phaser.GameObjects.Image, slot: number) => void,
  ): void {
    const first = Math.floor((scrollX * factor - start) / spacing);
    images.forEach((image, i) => {
      const slot = first + i;
      image.setX(snap(slot * spacing + start - scrollX * factor));
      dress(image, slot);
    });
  }

  /** Posição na tela de algo preso a uma camada que se repete. */
  private anchor(x: number, factor: number, scrollX: number): number {
    const shifted = x - scrollX * factor + 40;
    return snap(shifted - Math.floor(shifted / LAYER_WIDTH) * LAYER_WIDTH) - 40;
  }
}
