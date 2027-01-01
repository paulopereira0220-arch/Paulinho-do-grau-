/** Habilidades permanentes que o jogador encontra pelo mapa. */
export const ABILITIES = ['doubleJump'] as const;
export type AbilityId = (typeof ABILITIES)[number];
