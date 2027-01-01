import type Phaser from 'phaser';
import { sceneryConfig } from '../data';
import { random } from './graveyardArt';
import { TEXTURES } from './placeholderTextures';
import { swayFrame, TREE_FRAME, TREE_KINDS, TREE_SWAYS, WISP_FRAME, WISP_FRAMES } from './scenery/livingArt';
import type { Wind } from './scenery/Wind';

const FOG_Y = 196;
const FOG_HEIGHT = 128;
/** Largura das imagens de fundo: o que é preso a elas se repete junto. */
const LAYER_WIDTH = 1024;
const FAR = 0.12;
const MIDDLE = 0.35;
const NEAR = 0.6;
const TREE_SPACING = 430;
const TREE_COUNT = 4;
/** Janelas do mosteiro em paintFar: posição e tamanho. */
const WINDOWS = [292, 308, 338, 352] as const;
const BELL = { x: 381, y: 86 } as const;

/** Fundo em camadas que andam em velocidades diferentes, com vento, névoa, luzes e fogos-fátuos. */
export class Backdrop {
  private readonly fixed: Phaser.GameObjects.Image[];
  private readonly layers: { sprite: Phaser.GameObjects.TileSprite; factor: number; drift: number }[];
  private readonly trees: Phaser.GameObjects.Image[];
  private readonly windows: Phaser.GameObjects.Rectangle[];
  private readonly bell: Phaser.GameObjects.Image;
  private readonly wisps: { image: Phaser.GameObjects.Image; x: number; y: number; phase: number }[];

  constructor(scene: Phaser.Scene) {
    const { width, height } = scene.scale;
    this.fixed = [
      scene.add
        .image(width / 2, 0, TEXTURES.sky)
        .setOrigin(0.5, 0)
        .setDepth(-30),
      scene.add.image(0, 0, TEXTURES.vignette).setOrigin(0).setDisplaySize(width, height).setDepth(50),
    ];
    const layer = (key: string, factor: number, depth: number, drift = 0, y = 0, tall = height, alpha = 1) => ({
      factor,
      drift,
      sprite: scene.add.tileSprite(0, y, width, tall, key).setOrigin(0).setDepth(depth).setAlpha(alpha),
    });
    this.layers = [
      layer(TEXTURES.clouds, 0.04, -28, 5, 0, 256, 0.55),
      layer(TEXTURES.clouds, 0.07, -27, 11, -70, 256, 0.35),
      layer(TEXTURES.far, FAR, -25),
      layer(TEXTURES.middle, MIDDLE, -20),
      layer(TEXTURES.fog, 0.4, -18, 9, FOG_Y, FOG_HEIGHT, 0.2),
      layer(TEXTURES.fog, 0.7, -12, 16, FOG_Y + 26, FOG_HEIGHT, 0.14),
      // Névoa rala que passa na frente do personagem, rente ao chão.
      layer(TEXTURES.fog, 1.15, 40, 26, FOG_Y - 2, FOG_HEIGHT, 0.09),
    ];
    this.trees = Array.from({ length: TREE_COUNT }, () =>
      scene.add
        .image(0, 300, TEXTURES.tree)
        .setOrigin(TREE_FRAME.originX / TREE_FRAME.width, TREE_FRAME.originY / TREE_FRAME.height)
        .setDepth(-15),
    );
    this.windows = WINDOWS.map(() => scene.add.rectangle(0, 186, 5, 22, 0xf1e2a4).setOrigin(0).setDepth(-24));
    this.bell = scene.add.image(0, BELL.y, TEXTURES.bell).setOrigin(0.5, 0).setDepth(-24);
    const next = random(61);
    this.wisps = Array.from({ length: sceneryConfig.wisps }, (_, i) => ({
      image: scene.add
        .image(0, 0, TEXTURES.wisp)
        .setOrigin(WISP_FRAME.originX / WISP_FRAME.width, WISP_FRAME.originY / WISP_FRAME.height)
        .setDepth(-19),
      x: ((i + next() * 0.7) / sceneryConfig.wisps) * LAYER_WIDTH,
      y: 204 + next() * 34,
      phase: next() * 6,
    }));
    for (const object of this.objects()) object.setScrollFactor(0);
  }

  update(scrollX: number, wind: Wind): void {
    const time = wind.seconds;
    for (const { sprite, factor, drift } of this.layers) {
      sprite.tilePositionX = Math.round(scrollX * factor + time * drift);
    }
    const first = Math.floor((scrollX * NEAR) / TREE_SPACING) - 1;
    this.trees.forEach((image, i) => {
      const slot = first + i + 1;
      const kind = ((slot % TREE_KINDS) + TREE_KINDS) % TREE_KINDS;
      image
        .setX(Math.round(slot * TREE_SPACING + 150 - scrollX * NEAR - TREE_SPACING / 2))
        .setFrame(`${kind}-${swayFrame(wind.sway(slot * 90, 1.5), TREE_SWAYS)}`);
    });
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
          Math.round(y + Math.sin(t * 1.3) * 7 + Math.sin(t * 0.5) * 6),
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
    return [...this.fixed, ...sprites, ...this.trees, ...this.windows, this.bell, ...wisps];
  }

  /** Posição na tela de algo preso a uma camada que se repete. */
  private anchor(x: number, factor: number, scrollX: number): number {
    const shifted = x - scrollX * factor + 40;
    return Math.round(shifted - Math.floor(shifted / LAYER_WIDTH) * LAYER_WIDTH) - 40;
  }
}
