import Phaser from 'phaser';
import { INFERNO_PROPS, infernoFrames, type InfernoProp } from '../inferno/infernoArt';
import { TEXTURES } from '../placeholderTextures';
import type { AmbienceSpot } from './ambiencePlan';
import { BEHIND, flicker, frameAt, SHINING, Swing, type Moment, type Ornament } from './ornament';

type Build = (spot: AmbienceSpot) => Omit<Ornament, 'spot'>;
type InfernoOrnament = 'brazier' | 'spikeCage' | 'meatHook' | 'flayed' | 'geyser' | 'ribs' | 'soul' | 'crystal';

/** Um tom abaixo dos personagens, para ninguém sumir na frente deles. */
const DIM = 0xb4a4a4;
/** Segundos entre uma golfada de lava e outra. */
const GEYSER_EVERY = 4.6;

/** Enfeites do Inferno Absoluto, presos à sala. Só desenho: nem o jato de lava fere. */
export function infernoOrnaments(scene: Phaser.Scene): Record<InfernoOrnament, Build> {
  const sprite = (name: InfernoProp, x: number, y: number) =>
    scene.add.image(x, y, INFERNO_PROPS, `${name}-0`).setDepth(BEHIND);
  const standing = (name: InfernoProp, { x, y, seed }: AmbienceSpot) =>
    sprite(name, x, y + 3)
      .setOrigin(0.5, 1)
      .setFlipX(seed > 0.5);
  const light = (x: number, y: number, tint: number, scale: number) =>
    scene.add
      .image(x, y, TEXTURES.glow)
      .setTint(tint)
      .setScale(scale)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(SHINING);

  /** Mexe-se sozinho, e mais depressa quando o Paulinho chega perto. */
  const restless = (name: InfernoProp, calm: number, scared: number, reach: number): Build => {
    return (spot) => {
      const body = standing(name, spot).setTint(DIM);
      let beat = spot.seed * 20;
      return {
        images: [body],
        update: ({ dt, player }) => {
          beat += dt * (Math.abs(player.x - spot.x) < reach ? scared : calm);
          body.setFrame(`${name}-${frameAt(beat, infernoFrames(name))}`);
        },
      };
    };
  };
  /** Pendurado: balança com o vento e com quem passa. */
  const swinging = (name: InfernoProp, force: number): Build => {
    return ({ x, y, seed }) => {
      const body = sprite(name, x, y - 3)
        .setOrigin(0.5, 0)
        .setFlipX(seed > 0.5)
        .setTint(DIM);
      const swing = new Swing(force);
      return {
        images: [body],
        update: (moment: Moment) => {
          const pace = Math.abs(moment.player.x - x) < 90 ? 13 : 5;
          body
            .setAngle(swing.update(moment, x, y + 80))
            .setFrame(`${name}-${frameAt(moment.time * pace + seed * 9, infernoFrames(name))}`);
        },
      };
    };
  };

  return {
    flayed: restless('flayed', 4, 13, 110),
    ribs: restless('ribs', 7, 14, 110),
    soul: restless('soul', 4, 9, 100),
    spikeCage: swinging('hcage', 4),
    meatHook: swinging('meathook', 6),
    brazier: (spot) => {
      const body = standing('brazier', spot);
      const glow = light(spot.x, spot.y - 78, 0xff6a20, 3.4);
      return {
        images: [body, glow],
        update: ({ time }) => {
          body.setFrame(`brazier-${frameAt(time * 11 + spot.seed * 40, infernoFrames('brazier'))}`);
          glow.setAlpha(0.36 + flicker(time, spot.seed) * 0.1).setScale(3.4 + flicker(time, spot.seed + 0.3) * 0.14);
        },
      };
    },
    crystal: (spot) => {
      const body = standing('crystal', spot).setTint(DIM);
      const glow = light(spot.x, spot.y - 36, 0xff2860, 2);
      return {
        images: [body, glow],
        update: ({ time }) => {
          const beat = time * 4 + spot.seed * 9;
          body.setFrame(`crystal-${frameAt(beat, infernoFrames('crystal'))}`);
          glow.setAlpha(0.2 + Math.sin((beat / 6) * Math.PI * 2) * 0.09);
        },
      };
    },
    /** Borbulha baixinho e, de tempos em tempos, cospe lava. */
    geyser: (spot) => {
      const body = standing('geyser', spot);
      const glow = light(spot.x, spot.y - 14, 0xff7a20, 1.6);
      return {
        images: [body, glow],
        update: ({ time }) => {
          const age = (time + spot.seed * GEYSER_EVERY) % GEYSER_EVERY;
          const spit = 2 + Math.floor(age * 11);
          body.setFrame(`geyser-${spit < 10 ? spit : frameAt(time * 5, 2)}`);
          glow.setAlpha(spit < 10 ? 0.6 : 0.34 + flicker(time, spot.seed) * 0.06);
        },
      };
    },
  };
}
