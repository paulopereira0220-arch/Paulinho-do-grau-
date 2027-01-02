/** Habilidades que aparecem na barra de baixo da tela, na ordem em que são desenhadas. */
export const HUD_ABILITIES = ['heal', 'attack', 'parry', 'dash', 'dimensional', 'grab'] as const;
export type HudAbility = (typeof HUD_ABILITIES)[number];

/** Quanto falta para poder usar de novo, em segundos, e a espera inteira. */
export interface Wait {
  left: number;
  total: number;
}

/** A flecha mostra a espera no próprio botão. */
export type Waits = Record<HudAbility | 'shoot', Wait>;

export const NO_WAIT: Wait = { left: 0, total: 1 };
