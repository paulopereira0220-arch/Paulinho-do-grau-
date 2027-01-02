import Phaser from 'phaser';
import { random } from '../../art/noise';
import { PaintedBackdrop, type LayerMove, type Spot } from '../painted/PaintedBackdrop';
import type { InfernoTheme } from '../roomData';
import { flicker, frameAt } from '../scenery/ornament';
import type { Wind } from '../scenery/Wind';
import { INFERNO_PROPS, infernoFrames, infernoLayer, type InfernoProp } from './infernoArt';
import spots from './livingSpots.json';

// Há salas de duas telas de altura: as camadas sobem pouco, para a pintura cobrir a tela até o topo.
const MOVES: Record<InfernoTheme, Record<string, LayerMove>> = {
  gate: {
    sky: { side: 0.04, up: 0.03, depth: -29, tint: 0xffffff, drift: 6 },
    far: { side: 0.16, up: 0.08, depth: -25, tint: 0xd8b0b0 },
    mid: { side: 0.4, up: 0.16, depth: -20, tint: 0xffffff },
    near: { side: 0.72, up: 0.24, depth: -12, tint: 0xffffff },
  },
  lava: {
    sky: { side: 0.2, up: 0.06, depth: -29, tint: 0xffffff, fall: 46 },
    mid: { side: 0.38, up: 0.12, depth: -20, tint: 0xffffff },
    near: { side: 0.66, up: 0.16, depth: -12, tint: 0x8c7474 },
  },
  throne: {
    far: { side: 0.26, up: 0.1, depth: -25, tint: 0xffffff },
    mid: { side: 0.46, up: 0.18, depth: -20, tint: 0xc08898 },
    near: { side: 0.74, up: 0.28, depth: -12, tint: 0x8c5c6c },
  },
};
const LOOKS: Record<InfernoTheme, { void: number; fog: number; eyes: number; eyesOn: string }> = {
  gate: { void: 0x070203, fog: 0x6a1a1c, eyes: 4, eyesOn: 'mid' },
  lava: { void: 0x140302, fog: 0xa03410, eyes: 3, eyesOn: 'mid' },
  throne: { void: 0x0a0206, fog: 0x8c1a44, eyes: 3, eyesOn: 'mid' },
};
/** As caveiras de pedra acendem os olhos de vez em quando. */
const GAZE = { every: 9, open: 3.4 } as const;

/** Fundo do Inferno Absoluto: o portão das caveiras, a caverna de lava e o salão do trono. */
export class InfernoBackdrop extends PaintedBackdrop {
  /** Clarão no céu vermelho, atrás da cidade queimada. */
  private readonly flash: Phaser.GameObjects.Rectangle | null;
  private readonly chance = random(613);
  private nextFlash = 4;
  private flashed = 9;
  private last = 0;

  constructor(scene: Phaser.Scene, theme: InfernoTheme, bottom: number) {
    super(scene, MOVES[theme], LOOKS[theme], (layer) => infernoLayer(theme, layer), bottom);
    (spots[theme] as Spot[]).forEach((spot, i) => this.addSpot(spot, i));
    this.flash =
      theme === 'gate'
        ? scene.add
            .rectangle(0, 0, this.width, this.height, 0xffb080)
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(-28)
            .setAlpha(0)
        : null;
  }

  override update(scrollX: number, wind: Wind, scrollY: number): void {
    super.update(scrollX, wind, scrollY);
    if (!this.flash) return;
    const dt = wind.seconds - this.last;
    this.last = wind.seconds;
    this.nextFlash -= dt;
    this.flashed += dt;
    if (this.nextFlash <= 0) {
      this.nextFlash = 5 + this.chance() * 7;
      this.flashed = 0;
    }
    this.flash.setAlpha(Math.max(0, 1 - this.flashed / 0.8) ** 2 * 0.6);
  }

  override destroy(): void {
    super.destroy();
    this.flash?.destroy();
  }

  private own(name: InfernoProp, layer: string): Phaser.GameObjects.Image {
    return this.piece(INFERNO_PROPS, `${name}-0`, layer);
  }

  protected override addSpot(spot: Spot, index: number): void {
    const { layer, kind, x, variant, length } = spot;
    const seed = (index * 0.618) % 1;
    switch (kind) {
      case 'floatRock': {
        const rock = this.own(variant === 0 ? 'rock0' : 'rock1', layer);
        this.attach(spot, [rock], (px, py, { seconds }) =>
          rock
            .setPosition(px, py + Math.sin(seconds * (0.5 + seed * 0.3) + seed * 20) * 7)
            .setAngle(Math.sin(seconds * 0.37 + seed * 30) * 4),
        );
        return;
      }
      case 'bloodfall': {
        const blood = this.own('bloodfall', layer).setOrigin(0.5, 0);
        blood.setScale(1, length / 118);
        this.attach(spot, [blood], (px, py, { seconds }) =>
          blood
            .setPosition(px, py)
            .setFrame(`bloodfall-${frameAt(seconds * 13 + seed * 6, infernoFrames('bloodfall'))}`),
        );
        return;
      }
      case 'gaze': {
        // `length` é a distância do meio do rosto até cada olho; de perfil, só se vê um.
        const sides = length === 0 ? [0] : [-1, 1];
        const eyes = sides.map(() => this.scene.add.rectangle(0, 0, 4, 3, 0xffc040).setScrollFactor(0));
        const lights = sides.map(() => this.glow(0xff3010, 0.62, layer));
        for (const eye of eyes) eye.setDepth(lights[0]!.depth - 0.05);
        this.attach(spot, [...eyes, ...lights], (px, py, { seconds }) => {
          const age = (seconds + seed * GAZE.every) % GAZE.every;
          const force = Phaser.Math.Clamp(Math.min(age, GAZE.open - age) * 2, 0, 1);
          const look = Math.round(Math.sin(seconds * 1.7 + seed * 9) * 1.4);
          sides.forEach((side, i) => {
            eyes[i]!.setPosition(px + side * length + look, py).setAlpha(force);
            lights[i]!.setPosition(px + side * length, py).setAlpha(force * (0.8 + flicker(seconds, seed) * 0.15));
          });
        });
        return;
      }
      case 'heat':
      case 'window':
      case 'beam': {
        // Clarão que respira: a lava lá atrás, o fogo das janelas e a luz que cai do teto.
        const [tint, size, rest] = (
          {
            heat: [0xff6a18, variant === 1 ? 7.5 : 5, 0.3],
            window: [0xff2818, 3.6, 0.24],
            beam: [0xff7aa8, 8, 0.2],
          } as const
        )[kind];
        const light = this.glow(tint, size, layer);
        this.attach(spot, [light], (px, py, { seconds }) =>
          light
            .setPosition(px, py)
            .setAlpha(rest + Math.sin(seconds * 1.3 + seed * 20) * 0.07 + flicker(seconds * 0.5, seed) * 0.03),
        );
        return;
      }
      case 'hook': {
        const hook = this.own('meathook', layer).setOrigin(0.5, 0);
        this.attach(spot, [hook], (px, py, wind) =>
          hook.setPosition(px, py).setAngle(Math.sin(wind.seconds * 0.9 + seed * 20) * 3 + wind.sway(x, 1.4) * 5),
        );
        return;
      }
      default:
        super.addSpot(spot, index);
    }
  }
}
