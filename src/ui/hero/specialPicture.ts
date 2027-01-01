import type { SwordConfig, SwordId } from '../../data';
import { paintSpecial } from '../../weapons/swordArt';
import { el } from '../dom';
import { ICONS } from '../Hud';

const SPRITES: Record<SwordId, string | null> = {
  shadow: null,
  candle: 'wisp',
  wood: 'root',
  crystal: 'crystal',
  corn: 'popcorn',
  shell: 'jaws',
  spider: 'leg',
  water: 'wave',
  floral: 'plant',
  witch: 'bolt',
  ember: 'meteor',
  flesh: 'hand',
  horn: 'bull',
  elemental: 'pillar',
};

/** Retrato do golpe especial: o próprio desenho que aparece na luta. */
export function specialPicture({ id }: SwordConfig): HTMLElement {
  const sprite = SPRITES[id];
  if (!sprite) {
    const icon = el('span', 'special-icon');
    icon.innerHTML = `<svg viewBox="0 0 32 32">${ICONS.dimensional}</svg>`;
    return icon;
  }
  const canvas = el('canvas', 'special-picture');
  paintSpecial(canvas, sprite);
  return canvas;
}
