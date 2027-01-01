import type { BlessingId } from '../../data';
import { el } from '../dom';
import medals from './images/medals.webp';

/** Ordem dos medalhões na imagem. */
const ORDER: readonly BlessingId[] = ['toll', 'trail', 'mercy', 'agony', 'scar', 'harvest'];

export function medal(id: BlessingId): HTMLElement {
  const picture = el('i', 'medal');
  picture.style.backgroundImage = `url(${medals})`;
  picture.style.backgroundPositionX = `${(ORDER.indexOf(id) / (ORDER.length - 1)) * 100}%`;
  return picture;
}
