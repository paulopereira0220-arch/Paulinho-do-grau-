import { PixelCanvas } from '../../art/PixelCanvas';
import blackPikeman from './black-pikeman.png?inline';
import brownPikeman from './brown-pikeman.png?inline';
import clubBrute from './club-brute.png?inline';
import flailBrute from './flail-brute.png?inline';
import heretic from './heretic.png?inline';
import hornedDemon from './horned-demon.png?inline';
import { DEMON_POSES, IMP_POSES, PIKE_POSES } from './poses';
import type { Pose, SpriteRig } from './rig';

// Desenhos feitos pelo dono do projeto (references/inimigos-fase1.jpg), copiados pixel por pixel e virados para a direita.
// Não retocar nem repintar: as animações só movem partes inteiras.

export interface EnemyArt {
  url: string;
  rig: SpriteRig;
  /** Ampliação na tela. Use múltiplos de 0,5: cada pixel do desenho continua quadrado. */
  scale: number;
  poses: Record<string, readonly Pose[]>;
}

const leg = (x0: number, x1: number, top: number) => ({ x0, x1, top });

export const ENEMY_ART = {
  flailBrute: {
    url: flailBrute,
    scale: 1.5,
    rig: {
      width: 27,
      height: 34,
      centerX: 15,
      legs: [leg(7, 12, 29), leg(17, 22, 30)],
      weapon: [4, 25],
      mouth: [17, 15],
    },
    poses: IMP_POSES,
  },
  clubBrute: {
    url: clubBrute,
    scale: 1.5,
    rig: {
      width: 24,
      height: 33,
      centerX: 11,
      legs: [leg(3, 8, 28), leg(13, 18, 29)],
      weapon: [2, 10],
      mouth: [13, 15],
    },
    poses: IMP_POSES,
  },
  heretic: {
    url: heretic,
    scale: 1.5,
    rig: {
      width: 37,
      height: 51,
      centerX: 21,
      legs: [leg(11, 18, 39), leg(24, 30, 39)],
      weapon: [6, 9],
      mouth: [6, 9],
    },
    poses: IMP_POSES,
  },
  brownPikeman: {
    url: brownPikeman,
    scale: 1.5,
    rig: {
      width: 40,
      height: 36,
      centerX: 14,
      legs: [leg(5, 10, 30), leg(16, 22, 30)],
      weapon: [37, 17],
      mouth: [17, 16],
    },
    poses: PIKE_POSES,
  },
  blackPikeman: {
    url: blackPikeman,
    scale: 1.5,
    rig: {
      width: 40,
      height: 35,
      centerX: 14,
      legs: [leg(5, 10, 29), leg(16, 22, 29)],
      weapon: [37, 17],
      mouth: [17, 15],
    },
    poses: PIKE_POSES,
  },
  hornedDemon: {
    url: hornedDemon,
    scale: 2,
    rig: {
      width: 40,
      height: 62,
      centerX: 21,
      legs: [leg(7, 15, 52), leg(27, 35, 54)],
      weapon: [18, 3],
      mouth: [25, 33],
    },
    poses: DEMON_POSES,
  },
} satisfies Record<string, EnemyArt>;

export type EnemyArtId = keyof typeof ENEMY_ART;

const sources = new Map<string, PixelCanvas>();

/** Lê os desenhos antes de o jogo abrir. Eles vão dentro do próprio código, então não dependem da internet. */
export async function loadEnemyArt(): Promise<void> {
  await Promise.all(
    Object.entries(ENEMY_ART).map(async ([id, { url, rig }]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const context = Object.assign(document.createElement('canvas'), {
        width: rig.width,
        height: rig.height,
      }).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const canvas = new PixelCanvas(rig.width, rig.height);
      canvas.data.set(new Uint32Array(context.getImageData(0, 0, rig.width, rig.height).data.buffer));
      sources.set(id, canvas);
    }),
  );
}

export const enemySource = (id: string): PixelCanvas => sources.get(id)!;
