import type { SwordConfig } from '../../data';

const svg = (body: string) => `<svg viewBox="0 0 32 32" fill="currentColor">${body}</svg>`;

/** Cabeça com chifres. */
export const PROFILE_ICON = svg(
  '<path d="M6 3c-1 6 1 9 4 11 0-3 3-5.500 6-5.500s6 2.500 6 5.500c3-2 5-5 4-11 4 6 3 12-2 15l-1 4c-1 4-4 7-7 7s-6-3-7-7l-1-4C3 15 2 9 6 3zm5.500 14 4 2.500-3.500 1zm9 0-.500 3.500-3.500-1z"/>',
);
export const DOUBLE_JUMP_ICON = svg(
  '<path d="m16 3 9 9h-5.500v4h-7v-4H7z"/><path opacity=".6" d="m16 16 9 9h-5.500v4h-7v-4H7z"/>',
);

type Power = SwordConfig['power']['kind'];
const DROP = '<path d="M16 3c5 7 8 11 8 16a8 8 0 0 1-16 0c0-5 3-9 8-16z"/>';
const FLAME =
  '<path d="M17 2c1 6 8 9 8 17 0 6-4 10-9 10s-9-4-9-9c0-4 2-6 4-9 0 3 1 4 3 5 1-5-1-9 3-14zm-1 24c3 0 4-2 4-4s-2-3-3-6c-3 2-5 4-5 7 0 2 2 3 4 3z"/>';
const HEART =
  '<path d="M16 28C7 21 3 16 3 11c0-4 3-7 6.500-7C12 4 15 5.500 16 8c1-2.500 4-4 6.500-4C26 4 29 7 29 11c0 5-4 10-13 17z"/>';
const SNOW =
  '<path d="M15 2h2v6l4-3 1 2-5 3.500V14l3.500-2 .500-6h2l-.500 5 5-3 1 2-5 3 4.500 2-1 2-5.500-2.500L18 16.500l3.500 2 5.500-2.500 1 2-4.500 2 5 3-1 2-5-3 .500 5h-2l-.500-6-3.500-2v3.500l5 3.500-1 2-4-3v6h-2v-6l-4 3-1-2 5-3.500V19l-3.500 2-.500 6H9l.500-5-5 3-1-2 5-3L4 18l1-2 5.500 2.500 3.500-2-3.500-2L5 17l-1-2 4.500-2-5-3 1-2 5 3L9 6h2l.500 6 3.500 2v-3.500L10 7l1-2 4 3z"/>';
const SKULL =
  '<path fill-rule="evenodd" d="M16 2c7 0 12 4.500 12 11 0 4-2 7-5 8.500V27c0 1.500-1 3-3 3h-8c-2 0-3-1.500-3-3v-5.500C6 20 4 17 4 13 4 6.500 9 2 16 2zm-5 9.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm10 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM16 17l-2 4h4z"/>';

/** Desenho de cada poder. */
export const POWER_ICONS: Record<Power, string> = {
  none: svg('<path fill-rule="evenodd" d="M16 2 30 16 16 30 2 16zm0 6-8 8 8 8 8-8zm0 4 4 4-4 4-4-4z"/>'),
  burn: svg(FLAME),
  regen: svg(
    '<path d="M27 3c1 14-4 22-14 22-2 0-4-.500-5-1l-3 5-2-1C7 19 13 14 21 10 12 12 7 16 5 20 3 9 12 4 27 3z"/>',
  ),
  crit: svg('<path d="m16 1 3 10 10-5-6 9 8 5-10 1 1 10-7-8-8 8 2-10-9-2 9-4-6-9 10 5z"/>'),
  feast: svg(`${HEART}<path fill="#0b0708" d="M14.500 11h3v4h4v3h-4v4h-3v-4h-4v-3h4z"/>`),
  armor: svg(
    '<path fill-rule="evenodd" d="M16 2c4 3 8 4 12 4 0 12-4 19-12 24C8 25 4 18 4 6c4 0 8-1 12-4zm0 4v19c5-4 8-9 8.500-16-3-.300-6-1.200-8.500-3z"/>',
  ),
  poison: svg(SKULL),
  chill: svg(SNOW),
  bloom: svg(
    '<path d="M16 12c-4-4-4-8 0-11 4 3 4 7 0 11zm0 8c4 4 4 8 0 11-4-3-4-7 0-11zm-4-4c-4 4-8 4-11 0 3-4 7-4 11 0zm8 0c4-4 8-4 11 0-3 4-7 4-11 0z"/><circle cx="16" cy="16" r="3.500"/>',
  ),
  hex: svg(
    '<path fill-rule="evenodd" d="M16 1a15 15 0 1 1 0 30 15 15 0 0 1 0-30zm0 3a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 2 8.600 15H7.400zm0 20L7.400 11h17.200z"/>',
  ),
  blast: svg(
    '<path d="M13 9a10 10 0 1 1-9 10A10 10 0 0 1 13 9zM20 9c1-4 3-6 7-6v2.500c-3 0-4 1.500-5 5zM27 7l4 1-3 2 1 4-3-3-3 1 2-3z"/>',
  ),
  leech: svg(DROP),
  ram: svg(
    '<path d="M4 4c8 0 10 6 9 11h6c-1-5 1-11 9-11-3 3-3 6-3 9 0 5-3 7-5 8l-1 7h-6l-1-7c-2-1-5-3-5-8 0-3 0-6-3-9z"/>',
  ),
  duality: svg(
    '<path d="M15 3c-7 4-9 9-9 14 0 6 4 10 9 12z"/><path opacity=".55" d="M17 3v26l4-5 4 1-1-4 4-3-4-3 2-5-5 1z"/>',
  ),
};
