import Phaser from 'phaser';
import { random } from '../../art/noise';
import { PaintedBackdrop, type LayerMove, type Spot } from '../painted/PaintedBackdrop';
import type { VomitTheme } from '../roomData';
import { flicker, frameAt } from '../scenery/ornament';
import type { Wind } from '../scenery/Wind';
import spots from './livingSpots.json';
import { VOMIT_PROPS, vomitFrames, vomitLayer, type VomitProp } from './vomitArt';

const MOVES: Record<VomitTheme, Record<string, LayerMove>> = {
  terrace: {
    sky: { side: 0.03, up: 0.03, depth: -29, tint: 0xffffff },
    clouds: { side: 0.07, up: 0.05, depth: -27, tint: 0xffffff, drift: 5 },
    far: { side: 0.14, up: 0.1, depth: -25, tint: 0xffffff },
    mid: { side: 0.4, up: 0.26, depth: -20, tint: 0xb8acb4 },
    near: { side: 0.72, up: 0.34, depth: -12, tint: 0x584c60 },
  },
  // A torre é muito alta: as camadas sobem pouco, para a pintura cobrir a tela até o topo.
  belfry: {
    sky: { side: 0.05, up: 0.03, depth: -29, tint: 0xffffff, drift: 9 },
    far: { side: 0.3, up: 0.1, depth: -25, tint: 0xffffff },
    mid: { side: 0.42, up: 0.13, depth: -20, tint: 0xb0b0ac },
    near: { side: 0.72, up: 0.16, depth: -12, tint: 0x50584f },
  },
  fountain: {
    far: { side: 0.3, up: 0.1, depth: -25, tint: 0xffffff },
    mid: { side: 0.5, up: 0.2, depth: -20, tint: 0xb89c9c },
    near: { side: 0.75, up: 0.3, depth: -12, tint: 0x5c3c40 },
  },
};
const LOOKS: Record<VomitTheme, { void: number; fog: number; eyes: number; eyesOn: string }> = {
  terrace: { void: 0x05030c, fog: 0x5a3a70, eyes: 3, eyesOn: 'mid' },
  belfry: { void: 0x020403, fog: 0x3c5048, eyes: 5, eyesOn: 'mid' },
  fountain: { void: 0x080203, fog: 0x8a1c1c, eyes: 5, eyesOn: 'mid' },
};
/** De quanto em quanto tempo a lua abre o olho e por quanto tempo encara. */
const MOON = { every: 13, open: 4.2, lid: 0.5 } as const;
/** Os sinos tocam juntos: cada badalada empurra, e o balanço vai morrendo. */
const TOLL = { every: 10, fade: 0.32, big: 13, small: 20 } as const;
const HEARTBEAT = [0, 1, 2, 3, 4, 5, 6, 7, 0, 0, 0, 0] as const;

/** Fundo do Vômito do Belzebu: o adro sob a lua podre, o campanário e o salão da fonte. */
export class VomitBackdrop extends PaintedBackdrop {
  /** Clarão vermelho do lado de fora dos vitrais. */
  private readonly flash: Phaser.GameObjects.Rectangle | null;
  private readonly chance = random(97);
  private nextFlash = 5;
  private flashed = 9;
  private last = 0;

  constructor(scene: Phaser.Scene, theme: VomitTheme, bottom: number) {
    super(scene, MOVES[theme], LOOKS[theme], (layer) => vomitLayer(theme, layer), bottom);
    (spots[theme] as Spot[]).forEach((spot, i) => this.addSpot(spot, i));
    this.flash =
      theme === 'belfry'
        ? scene.add
            .rectangle(0, 0, this.width, this.height, 0xffd0c8)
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
      this.nextFlash = 5 + this.chance() * 8;
      this.flashed = 0;
    }
    // Dois estalos seguidos, como relâmpago de verdade.
    const again =
      this.flashed > 0.16 ? Math.max(0, 1 - (this.flashed - 0.16) / 0.7) : Math.max(0, 1 - this.flashed * 9);
    this.flash.setAlpha(again ** 2 * 0.7);
  }

  override destroy(): void {
    super.destroy();
    this.flash?.destroy();
  }

  private own(name: VomitProp, layer: string, frame = 0): Phaser.GameObjects.Image {
    return this.piece(VOMIT_PROPS, `${name}-${frame % vomitFrames(name)}`, layer);
  }

  protected override addSpot(spot: Spot, index: number): void {
    const { layer, kind, x, variant } = spot;
    const seed = (index * 0.618) % 1;
    switch (kind) {
      case 'moon': {
        const halo = this.glow(0xff7a20, 9, layer);
        const moon = this.own('moon', layer);
        const clouds = this.sheet('clouds');
        this.attach(spot, [halo, moon], (px, py, { seconds }) => {
          const age = (seconds + MOON.every - 6) % MOON.every;
          // Abre devagar, pisca no meio e fecha.
          const lids = Math.min(age / MOON.lid, (MOON.open - age) / MOON.lid);
          const blink = Math.abs(age - MOON.open * 0.55) < 0.09 ? 0 : 1;
          const frame = Phaser.Math.Clamp(Math.ceil(lids * 3) * blink, 0, 3);
          const stare = age < MOON.open ? Math.round(Math.sin(seconds * 2.2) * 2) : 0;
          moon.setPosition(px + stare, py).setFrame(`moon-${frame}`);
          // As nuvens se afastam enquanto ela encara.
          clouds?.setAlpha(1 - 0.72 * Phaser.Math.Clamp(Math.min(age + 0.8, MOON.open + 0.8 - age) / 0.8, 0, 1));
          halo.setPosition(px, py).setAlpha(0.34 + Math.sin(seconds * 0.8) * 0.05 + (frame > 0 ? 0.1 : 0));
        });
        return;
      }
      case 'window': {
        // Alguém se enforcou lá dentro; de vez em quando, um inseto enorme passa na frente.
        const light = this.glow(0xff9a30, 2.6, layer);
        const shadow = this.own('vwindow', layer).setOrigin(0.5, 1).clearTint();
        this.attach(spot, [light, shadow], (px, py, { seconds }) => {
          const turn = (seconds + seed * 12) % 12;
          const frame = turn < 1.2 ? 6 + Math.floor(turn / 0.3) : frameAt(seconds * 1.6 + seed * 9, 6);
          shadow.setPosition(px, py - 1).setFrame(`vwindow-${frame}`);
          light.setPosition(px, py - 24).setAlpha(0.42 + flicker(seconds * 0.6, seed) * 0.12);
        });
        return;
      }
      case 'gargoyle': {
        const body = this.own('gargoyle', layer).setFlipX(variant === 1);
        body.setOrigin(variant === 1 ? 58 / 74 : 16 / 74, 30 / 104);
        this.attach(spot, [body], (px, py, { seconds }) => {
          const age = (seconds + seed * 9) % 6.5;
          // Engole, enche o papo e vomita.
          const frame =
            age < 3.4
              ? frameAt(age * 1.2, 2)
              : age < 3.9
                ? 2 + Math.floor((age - 3.4) * 4)
                : age < 6.1
                  ? 4 + frameAt(age * 9, 4)
                  : 8 + Math.floor((age - 6.1) * 5);
          body.setPosition(px, py).setFrame(`gargoyle-${Math.min(9, frame)}`);
        });
        return;
      }
      case 'bell':
      case 'bigbell': {
        const big = kind === 'bigbell';
        const bell = this.own(kind, layer).setOrigin(0.5, 0.02);
        const tongue = big ? this.own('clapper', layer).setOrigin(0.5, 0) : null;
        tongue?.setDepth(tongue.depth - 0.1);
        const reach = big ? 128 : 0;
        this.attach(spot, tongue ? [tongue, bell] : [bell], (px, py, wind) => {
          const age = (wind.seconds + TOLL.every - 2) % TOLL.every;
          const rising = Math.min(1, age / 1.4);
          const force = rising * Math.exp(-age * TOLL.fade) * (big ? TOLL.big : TOLL.small);
          const pace = big ? 2.1 : 3;
          const angle = Math.sin(age * pace) * force + wind.sway(x, 1.4) * 0.8;
          bell.setPosition(px, py).setAngle(angle);
          if (!tongue) return;
          // O badalo é um enforcado: chega sempre atrasado.
          const turn = Phaser.Math.DegToRad(angle);
          const late = Math.sin(age * pace - 0.9) * force * 1.7;
          tongue.setPosition(px - Math.sin(turn) * reach, py + Math.cos(turn) * reach).setAngle(late);
        });
        return;
      }
      case 'gear': {
        const gear = this.own(variant === 0 ? 'gear0' : 'gear1', layer);
        const pace = variant === 0 ? 14 : -18.7;
        this.attach(spot, [gear], (px, py, { seconds }) => {
          // Anda aos trancos, dente por dente.
          const tick = seconds * 1.6;
          const step = Math.floor(tick) + Math.min(1, (tick % 1) * 3);
          gear.setPosition(px, py).setAngle(step * pace + seed * 90);
        });
        return;
      }
      case 'torchred': {
        // Só a parte de cima da tocha, presa na parede.
        const torch = this.own('torchred', layer).setOrigin(0.5, 0.4).setCrop(0, 0, 34, 50).clearTint();
        const light = this.glow(0xff3c18, 4.4, layer);
        this.attach(spot, [torch, light], (px, py, { seconds }) => {
          torch.setPosition(px, py + 22).setFrame(`torchred-${frameAt(seconds * 10 + seed * 40, 6)}`);
          light.setPosition(px, py).setAlpha(0.4 + flicker(seconds, seed) * 0.12);
        });
        return;
      }
      case 'berries':
      case 'heart': {
        const meat = this.own(kind, layer).setOrigin(0.5, kind === 'berries' ? 1 : 0.5);
        const light = kind === 'heart' ? this.glow(0xff2010, 2.4, layer) : null;
        this.attach(spot, light ? [meat, light] : [meat], (px, py, { seconds }) => {
          const beat = HEARTBEAT[frameAt(seconds * 11 + seed * 12, HEARTBEAT.length)]!;
          const frame = kind === 'heart' ? beat : frameAt(seconds * 5 + seed * 8, 8);
          meat.setPosition(px, py).setFrame(`${kind}-${frame}`);
          light?.setPosition(px, py).setAlpha(0.07 + (beat === 2 || beat === 4 ? 0.12 : 0));
        });
        return;
      }
      case 'swarm': {
        const flies = Array.from({ length: 9 }, () => this.own('fly', layer).clearTint());
        this.attach(spot, flies, (px, py, { seconds }) =>
          flies.forEach((fly, i) => {
            const turn = seconds * (1.6 + (i % 4) * 0.5) + i * 2.4;
            const wide = 16 + (i % 5) * 9;
            fly
              .setPosition(
                px + Math.sin(turn) * wide + Math.sin(turn * 3.1) * 6,
                py + Math.cos(turn * 1.3) * wide * 0.5,
              )
              .setFlipX(Math.cos(turn) < 0)
              .setFrame(`fly-${frameAt(seconds * 24 + i, 3)}`);
          }),
        );
        return;
      }
      default:
        super.addSpot(spot, index);
    }
  }
}
