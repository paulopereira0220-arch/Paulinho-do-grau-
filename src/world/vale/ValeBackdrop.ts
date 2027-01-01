import Phaser from 'phaser';
import { PaintedBackdrop, type LayerMove, type Spot } from '../painted/PaintedBackdrop';
import type { ValeTheme } from '../roomData';
import { flicker, frameAt } from '../scenery/ornament';
import spots from './livingSpots.json';
import { valeFrames, valeLayer, type ValeLayer } from './valeArt';

const LAYERS: Record<ValeLayer, LayerMove> = {
  far: { side: 0.14, up: 0.1, depth: -28, tint: 0xffffff },
  // A copa das árvores anda um pouquinho com o vento.
  canopy: { side: 0.24, up: 0.14, depth: -24, tint: 0xffffff, sway: 4 },
  mid: { side: 0.4, up: 0.26, depth: -20, tint: 0xb8c0b0 },
  near: { side: 0.72, up: 0.34, depth: -12, tint: 0x5c6458 },
};

/** `sink`: quanto a pintura mais longe desce, para o rosto dos gigantes caber na tela. */
const LOOKS: Record<ValeTheme, { void: number; fog: number; ray: number; eyes: number; sink: number }> = {
  swamp: { void: 0x040a06, fog: 0x3c8a50, ray: 0x50d078, eyes: 7, sink: 0 },
  waxcave: { void: 0x020401, fog: 0x56683a, ray: 0xffc060, eyes: 6, sink: 0 },
  titans: { void: 0x040a05, fog: 0x86a468, ray: 0xeaffc4, eyes: 4, sink: 62 },
};

/** Fundo do Vale do Enxofre: pinturas em camadas, com corpos, velas, janelas, luzes e bichos vivos por cima. */
export class ValeBackdrop extends PaintedBackdrop {
  constructor(
    scene: Phaser.Scene,
    private readonly theme: ValeTheme,
    bottom: number,
  ) {
    const { sink, ...look } = LOOKS[theme];
    const moves = { ...LAYERS, far: { ...LAYERS.far, sink } };
    super(scene, moves, { ...look, eyesOn: 'mid' }, (layer) => valeLayer(theme, layer as ValeLayer), bottom);
    (spots[theme] as Spot[]).forEach((spot, i) => this.addSpot(spot, i));
  }

  protected override addSpot(spot: Spot, index: number): void {
    const { layer, kind, x, variant } = spot;
    const seed = (index * 0.618) % 1;
    switch (kind) {
      case 'lamp': {
        const lamp = this.sprite('lamp', 0, layer).setOrigin(0.5, 0).clearTint();
        const light = this.glow(0x30e0f0, 2.6, layer);
        this.attach(spot, [lamp, light], (px, py, wind) => {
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
        this.attach(spot, shadow ? [light, shadow] : [light], (px, py, { seconds }) => {
          light.setPosition(px, py - 26).setAlpha(0.5 + flicker(seconds * 0.6, seed) * 0.1);
          shadow?.setPosition(px, py).setFrame(`window-${frameAt(seconds * 9, 10)}`);
        });
        return;
      }
      case 'impaled':
      case 'tentacle': {
        const body = this.sprite(kind, 0, layer)
          .setOrigin(0.5, 1)
          .setFlipX(index % 2 === 0);
        const count = valeFrames(kind);
        this.attach(spot, [body], (px, py, { seconds }) => {
          // O empalado treme aos trancos; o tentáculo não para.
          const shaking = kind === 'tentacle' || Math.sin(seconds * 0.9 + seed * 20) > 0.1;
          body.setPosition(px, py).setFrame(`${kind}-${shaking ? frameAt(seconds * 8 + seed * 20, count) : 0}`);
        });
        return;
      }
      case 'glint': {
        const shine = this.sprite('glint', 0, layer).clearTint();
        this.attach(spot, [shine], (px, py, { seconds }) => {
          const beat = Math.floor(seconds * 5 + seed * 40) % 14;
          shine.setPosition(px, py).setFrame(`glint-${beat < 4 ? beat : beat < 7 ? 6 - beat : 0}`);
          shine.setAlpha(beat < 7 ? 0.8 : 0);
        });
        return;
      }
      case 'ray': {
        const beam = this.sprite('ray', index, layer)
          .setOrigin(0.5, 0.05)
          .setTint(LOOKS[this.theme].ray)
          .setScale(1.25, 1);
        beam.setBlendMode(Phaser.BlendModes.ADD);
        this.attach(spot, [beam], (px, py, { seconds }) => {
          beam.setPosition(px, py - 20).setAngle((seed - 0.5) * 24 + Math.sin(seconds * 0.2 + seed * 9) * 3);
          beam.setAlpha(0.34 + Math.sin(seconds * 0.6 + seed * 20) * 0.16);
        });
        return;
      }
      default:
        super.addSpot(spot, index);
    }
  }
}
