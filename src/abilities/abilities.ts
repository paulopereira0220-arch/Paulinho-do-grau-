/** Habilidades permanentes que o jogador encontra pelo mapa. */
export const ABILITIES = ['doubleJump'] as const;
export type AbilityId = (typeof ABILITIES)[number];
/** O Paulinho já começa sabendo. Pedido do dono: pulo duplo com dois toques desde a primeira sala. */
export const STARTING_ABILITIES: readonly AbilityId[] = ['doubleJump'];
