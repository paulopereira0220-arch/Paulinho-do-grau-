import Phaser from 'phaser';
import { TEXTURES } from '../placeholderTextures';
import { VOMIT_PROPS, vomitFrames, type VomitProp } from '../vomit/vomitArt';
import type { AmbienceSpot } from './ambiencePlan';
import { BEHIND, flicker, frameAt, SHINING, Swing, type Moment, type Ornament } from './ornament';

type Build = (spot: AmbienceSpot) => Omit<Ornament, 'spot'>;
type VomitOrnament =
  'torchRed' | 'candelabra' | 'crucified' | 'idol' | 'berries' | 'maggots' | 'spiked' | 'roses' | 'tollBell' | 'swarm';

const FLIES = 8;

/** Enfeites macabros do Vômito do Belzebu, presos à sala. Só desenho. */
export function vomitOrnaments(scene: Phaser.Scene): Record<VomitOrnament, Build> {
  const sprite = (name: VomitProp, x: number, y: number) =>
    scene.add.image(x, y, VOMIT_PROPS, `${name}-0`).setDepth(BEHIND);
  const standing = (name: VomitProp, { x, y, seed }: AmbienceSpot) =>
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

  const burning = (name: 'torchred' | 'candelabra', up: number, tint: number, scale: number): Build => {
    return (spot) => {
      const body = standing(name, spot);
      const glow = light(spot.x, spot.y - up, tint, scale);
      return {
        images: [body, glow],
        update: ({ time }) => {
          body.setFrame(`${name}-${frameAt(time * 10 + spot.seed * 40, vomitFrames(name))}`);
          glow.setAlpha(0.34 + flicker(time, spot.seed) * 0.1).setScale(scale + flicker(time, spot.seed + 0.3) * 0.12);
        },
      };
    };
  };

  /** Mexe-se sozinho, e mais depressa quando o Paulinho chega perto. */
  const restless = (name: VomitProp, calm: number, scared: number, reach: number): Build => {
    return (spot) => {
      const body = standing(name, spot);
      let beat = spot.seed * 20;
      return {
        images: [body],
        update: ({ dt, player }) => {
          beat += dt * (Math.abs(player.x - spot.x) < reach ? scared : calm);
          body.setFrame(`${name}-${frameAt(beat, vomitFrames(name))}`);
        },
      };
    };
  };

  return {
    torchRed: burning('torchred', 76, 0xff3c18, 3.2),
    candelabra: burning('candelabra', 58, 0xffa040, 2.2),
    crucified: restless('crucified', 4, 13, 100),
    idol: restless('idol', 3, 9, 90),
    berries: restless('berries', 5, 12, 80),
    maggots: restless('maggots', 8, 15, 90),
    spiked: restless('spiked', 4, 11, 90),
    /** Roseira morta: balança com o vento e se afasta de quem passa. */
    roses: ({ x, y, seed }) => {
      const vine = sprite('roses', x, y - 3)
        .setOrigin(0.5, 0)
        .setFlipX(seed > 0.5);
      const swing = new Swing(5);
      return {
        images: [vine],
        update: (moment: Moment) => {
          vine.setAngle(swing.update(moment, x, y + 40));
          vine.setFrame(`roses-${frameAt(moment.time * (4 + moment.wind.strength(x) * 4) + seed * 9, 8)}`);
        },
      };
    },
    tollBell: ({ x, y }) => {
      const bell = sprite('bell', x, y - 2).setOrigin(0.5, 0);
      const swing = new Swing(4);
      return { images: [bell], update: (moment: Moment) => bell.setAngle(swing.update(moment, x, y + 60)) };
    },
    /** Nuvem de moscas: segue o Paulinho quando ele passa e depois volta. */
    swarm: ({ x, y, seed }) => {
      const flies = Array.from({ length: FLIES }, () => sprite('fly', x, y).setDepth(6));
      const center = { x, y: y + 20 };
      return {
        images: flies,
        update: ({ time, dt, player }) => {
          const drawn = Math.abs(player.x - x) < 130 && Math.abs(player.y - 40 - y) < 90;
          const goal = drawn ? { x: player.x, y: player.y - 46 } : { x, y: y + 20 };
          const pull = 1 - Math.exp(-1.6 * dt);
          center.x += (goal.x - center.x) * pull;
          center.y += (goal.y - center.y) * pull;
          flies.forEach((fly, i) => {
            const turn = time * (2 + (i % 4) * 0.6) + i * 2.4 + seed * 9;
            const wide = 13 + (i % 4) * 8;
            fly
              .setPosition(
                center.x + Math.sin(turn) * wide + Math.sin(turn * 3.3) * 5,
                center.y + Math.cos(turn * 1.4) * wide * 0.6,
              )
              .setFlipX(Math.cos(turn) < 0)
              .setFrame(`fly-${frameAt(time * 24 + i, 3)}`);
          });
        },
      };
    },
  };
}
