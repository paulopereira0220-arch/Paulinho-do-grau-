import { PixelCanvas } from '../../art/PixelCanvas';
import { loadPixels } from '../../core/loadPixels';
import type { SwordConfig } from '../../data';
import type { PlayerActionName } from '../PlayerCombat';
import heroSheet from './hero.png?inline';

// Quadros tirados do vídeo do dono (references/paulinho-espada.mp4), pixel por pixel, virados para a direita.
// Não retocar nem repintar. Os três últimos são o quadro 51 girado, para a pirueta do pulo duplo.

/** Tamanho de cada quadro e o ponto entre os pés. */
export const HERO_FRAME = { width: 159, height: 105, originX: 58, originY: 92 } as const;
export const HERO_SHEET = { columns: 11, count: 69 } as const;

interface HeroAnimationArt {
  frames: readonly number[];
  /** No vídeo o corpo às vezes fica à frente dos pés; isto o traz de volta para cima da colisão. */
  shift?: number;
}

/** Animações que correm pelo relógio. A velocidade de cada uma está em playerView.json. */
export const HERO_ANIMATIONS = {
  idle: { frames: [0, 1, 2, 3, 4, 5] },
  run: { frames: [6, 7, 8, 9, 10, 11], shift: -10 },
  jump: { frames: [48, 49], shift: -12 },
  apex: { frames: [50], shift: -12 },
  doubleJump: { frames: [51, 66, 67, 68] },
  fall: { frames: [51, 52] },
  land: { frames: [56, 57, 58] },
  turn: { frames: [29], shift: -10 },
  dash: { frames: [7], shift: -8 },
  hurt: { frames: [19, 57] },
  dead: { frames: [19, 57, 56] },
  heal: { frames: [60, 61, 62, 63, 64, 65] },
} satisfies Record<string, HeroAnimationArt>;
export type HeroAnimation = keyof typeof HERO_ANIMATIONS;

interface HeroActionArt {
  windup: readonly number[];
  active: readonly number[];
  recovery: readonly number[];
  shift?: number;
}

/** Golpes: os quadros de cada fase se dividem pela duração dela, em combat.json. */
export const HERO_ACTIONS: Record<PlayerActionName, HeroActionArt> = {
  // Corte de cima para baixo.
  attack1: { windup: [12, 13, 14], active: [15, 16], recovery: [17, 18, 19] },
  // Corte de lado.
  attack2: { windup: [20, 21, 22], active: [23, 24], recovery: [25, 26, 27, 29] },
  // Estocada.
  attack3: { windup: [30, 31, 32], active: [33, 34], recovery: [35, 36, 37, 40, 41] },
  // Meia-lua no ar.
  airAttack: { windup: [44], active: [45, 46], recovery: [47, 48, 49], shift: -8 },
  // Abaixa, junta força com a espada para trás e rasga o espaço em um salto.
  dimensional: { windup: [42, 43], active: [45, 46], recovery: [47, 48, 49, 50, 57] },
  execute: { windup: [51, 52], active: [53], recovery: [54, 55, 56, 57] },
  // De lado, com um braço apontado e o outro puxando a corda. O arco é desenhado à parte (HeldBow).
  shoot: { windup: [30, 31], active: [31], recovery: [31, 30] },
  // Espada atravessada na frente do corpo.
  parry: { windup: [41], active: [40], recovery: [41, 57] },
};

/** Pose de quem usa o golpe especial de uma espada da loja. A da inicial é a de `dimensional`. */
export const SPECIAL_POSES: Record<SwordConfig['special']['pose'], HeroActionArt> = {
  rift: HERO_ACTIONS.dimensional,
  // Espada lá no alto e depois cravada no chão.
  slam: { windup: [12, 13, 14], active: [15, 16], recovery: [17, 18, 19] },
  // Junta a força na mão livre.
  raise: { windup: [60, 61, 62, 63, 64], active: [65, 60], recovery: [61, 62, 57] },
  thrust: HERO_ACTIONS.attack3,
  sweep: HERO_ACTIONS.attack2,
  // Abaixado, com a espada para trás, enquanto tudo acontece em volta.
  stand: { windup: [42, 43], active: [43, 42], recovery: [43, 42, 43, 57] },
};

let sheet: PixelCanvas | null = null;

/** Lê a folha antes de o jogo abrir. Ela vai dentro do próprio código e não depende da internet. */
export async function loadHeroArt(): Promise<void> {
  const rows = Math.ceil(HERO_SHEET.count / HERO_SHEET.columns);
  sheet = await loadPixels(heroSheet, HERO_FRAME.width * HERO_SHEET.columns, HERO_FRAME.height * rows);
}

/** A folha inteira, para quem precisa fazer uma cópia. */
export const heroPixels = (): PixelCanvas => sheet!;

export function heroFrame(index: number): PixelCanvas {
  const { width, height } = HERO_FRAME;
  const left = (index % HERO_SHEET.columns) * width;
  const top = Math.floor(index / HERO_SHEET.columns) * height;
  const frame = new PixelCanvas(width, height);
  for (let y = 0; y < height; y++) {
    const from = (top + y) * sheet!.width + left;
    frame.data.set(sheet!.data.subarray(from, from + width), y * width);
  }
  return frame;
}
