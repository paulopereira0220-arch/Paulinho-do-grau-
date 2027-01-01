import Phaser from 'phaser';
import { TEXTURES } from '../placeholderTextures';
import { VALE_PROPS, valeFrames, type ValeProp } from '../vale/valeArt';
import type { AmbienceSpot } from './ambiencePlan';
import { BEHIND, flicker, frameAt, SHINING, Swing, type Moment, type Ornament } from './ornament';

type Build = (spot: AmbienceSpot) => Omit<Ornament, 'spot'>;
type ValeOrnament =
  'corpse' | 'guts' | 'impaled' | 'tentacle' | 'gore' | 'skullpile' | 'mushroom' | 'waxskull' | 'eyestalk';

/** Batida do coração: dois golpes e uma pausa. */
const HEARTBEAT = [0, 1, 2, 3, 1, 2, 3, 4, 5, 0, 0, 0] as const;

/** Enfeites grotescos do Vale, presos à sala. Só desenho. */
export function valeOrnaments(scene: Phaser.Scene): Record<ValeOrnament, Build> {
  const sprite = (name: ValeProp, x: number, y: number, frame = 0) =>
    scene.add.image(x, y, VALE_PROPS, `${name}-${frame}`).setDepth(BEHIND);
  const standing = (name: ValeProp, { x, y, seed }: AmbienceSpot) =>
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

  /** Pende do teto, balança e pinga sangue. */
  const hanging = (name: 'body' | 'guts', force: number): Build => {
    return ({ x, y, floor, seed }) => {
      const body = sprite(name, x, y - 3, Math.floor(seed * valeFrames(name))).setOrigin(0.5, 0);
      const drop = scene.add.rectangle(x, y, 2, 4, 0xb81a14).setDepth(BEHIND);
      const swing = new Swing(force);
      const from = y + body.height - 12;
      return {
        images: [body, drop],
        update: (moment: Moment) => {
          const angle = swing.update(moment, x, y + 80);
          body.setAngle(angle + Math.sin(moment.time * 0.9 + seed * 20) * 1.5);
          const fall = ((moment.time + seed * 9) % 1.7) ** 2 * 310;
          drop.setPosition(x - Math.sin(Phaser.Math.DegToRad(angle)) * body.height, from + fall);
          drop.setVisible(from + fall < floor - 2);
        },
      };
    };
  };

  return {
    corpse: hanging('body', 6),
    guts: hanging('guts', 8),
    /** Ainda vivo: treme mais quando o Paulinho chega perto. */
    impaled: (spot) => {
      const body = standing('impaled', spot);
      return {
        images: [body],
        update: ({ time, player }) => {
          const near = Math.abs(player.x - spot.x) < 110;
          const shaking = near || Math.sin(time * 0.8 + spot.seed * 20) > 0.3;
          body.setFrame(`impaled-${shaking ? frameAt(time * (near ? 13 : 7) + spot.seed * 9, 6) : 0}`);
        },
      };
    },
    /** Afunda na lama quando alguém chega perto e volta depois. */
    tentacle: (spot) => {
      const body = standing('tentacle', spot);
      const { width, height } = body;
      let out = 1;
      return {
        images: [body],
        update: ({ time, dt, player }) => {
          const scared = Math.abs(player.x - spot.x) < 54 && Math.abs(player.y - spot.y) < 70;
          out = Phaser.Math.Clamp(out + (scared ? -dt * 4 : dt * 0.9), 0, 1);
          body.setFrame(`tentacle-${frameAt(time * 8 + spot.seed * 20, 8)}`);
          const shown = Math.round(height * out);
          body.setCrop(0, 0, width, shown).setY(spot.y + 3 + height - shown);
        },
      };
    },
    /** Monte de carne com o coração batendo e moscas em volta. */
    gore: (spot) => {
      const meat = standing('gore', spot);
      const flies = Array.from({ length: 5 }, () => scene.add.rectangle(0, 0, 1, 1, 0x0a0c06).setDepth(6));
      return {
        images: [meat, ...flies],
        update: ({ time, player }) => {
          const near = Math.abs(player.x - spot.x) < 90;
          const beat = HEARTBEAT[frameAt(time * (near ? 17 : 11) + spot.seed * 12, HEARTBEAT.length)]!;
          meat.setFrame(`gore-${beat}`);
          flies.forEach((fly, i) => {
            const turn = time * (3 + i * 0.7) + i * 2.1;
            fly.setPosition(
              spot.x + Math.sin(turn) * (10 + i * 4) + Math.sin(turn * 3.7) * 4,
              spot.y - 26 + Math.cos(turn * 1.4) * 9 - i * 2,
            );
          });
        },
      };
    },
    /** Um verme entra e sai do olho da caveira. */
    skullpile: (spot) => {
      const pile = standing('skullpile', spot);
      return {
        images: [pile],
        update: ({ time }) => {
          const step = frameAt(time * 6 + spot.seed * 40, 22);
          pile.setFrame(`skullpile-${Math.min(7, step)}`);
        },
      };
    },
    mushroom: (spot) => {
      const caps = standing('mushroom', spot);
      const glow = light(spot.x, spot.y - 16, 0x30ffb0, 1.5);
      return {
        images: [caps, glow],
        update: ({ time }) => {
          const pulse = time * 1.1 + spot.seed * 9;
          caps.setFrame(`mushroom-${frameAt(pulse * 2, 4)}`);
          glow.setAlpha(0.28 + Math.sin(pulse * Math.PI) * 0.1);
        },
      };
    },
    waxskull: (spot) => {
      const wax = standing('waxskull', spot);
      const glow = light(spot.x, spot.y - 32, 0xffa040, 2.2);
      return {
        images: [wax, glow],
        update: ({ time }) => {
          wax.setFrame(`waxskull-${frameAt(time * 9 + spot.seed * 40, 5)}`);
          glow.setAlpha(0.36 + flicker(time, spot.seed) * 0.08);
        },
      };
    },
    /** O olho segue o Paulinho e pisca; fecha de medo quando ele encosta. */
    eyestalk: (spot) => {
      const eye = standing('eyestalk', spot).setFlipX(false);
      return {
        images: [eye],
        update: ({ time, player }) => {
          const aside = player.x - spot.x;
          const beat = (time + spot.seed * 9) % 3.1;
          const look = Math.abs(aside) < 26 ? 1 : aside < 0 ? 0 : 2;
          const shut = Math.abs(aside) < 15 || beat < 0.1 ? 4 : beat < 0.2 ? 3 : look;
          eye.setFrame(`eyestalk-${shut}`).setAngle(Math.sin(time * 1.4 + spot.seed * 9) * 4);
        },
      };
    },
  };
}
