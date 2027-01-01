import type { SwordConfig } from '../data';
import { GRIPS, SHOP_TEXTURES, SWORD_FRAME } from '../weapons/swordArt';
import type { BrokenBody } from './BrokenBody';

/** O chefe que segura o Paulinho. */
export interface Holder {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  readonly holdTime?: number | null;
}

/** Cena em que um chefe acaba com o Paulinho. Só desenho: a vida já tinha acabado. */
export interface DeathScene {
  readonly isOver: boolean;
  /** Já pegou? A partir daí o desenho comum do Paulinho some. */
  readonly hasGrabbed: boolean;
  readonly holder: Holder;
  /** A câmera deixa o chefe e fica só no que sobrou do Paulinho. */
  readonly showsRemains?: boolean;
  render(dt: number, hero: { x: number; y: number }, skip: boolean): void;
}

/** Põe a espada que ele estava usando no lugar da espada do desenho original. */
export function holdEquipped<Name extends string>(body: BrokenBody<Name | 'sword'>, sword: SwordConfig): void {
  if (sword.price <= 0) return;
  const { guard: at, angle, scale } = GRIPS[0]!;
  const { width, guard } = SWORD_FRAME;
  body.replace(
    'sword',
    { texture: SHOP_TEXTURES.swords, frame: `${sword.id}-0`, origin: { x: guard / width, y: 0.5 } },
    { at, angle, scale, half: { x: 40, y: 7 } },
  );
}
