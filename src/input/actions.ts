// Todas as ações do jogo. Toque, teclado e controle só conhecem estes nomes.
export const ACTIONS = [
  'left',
  'right',
  'up',
  'down',
  'attack',
  'jump',
  'dash',
  'parry',
  'dimensional',
  'grab',
  'shoot',
  'heal',
  'interact',
  'map',
  'pause',
] as const;

export type Action = (typeof ACTIONS)[number];
export type InputDevice = 'touch' | 'keyboard' | 'gamepad';
