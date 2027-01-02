/** Pixels da tela para cada pixel do jogo. App.ts avisa quando a resolução muda. */
let density = 1;

export function setPixelDensity(value: number): void {
  density = value;
}

/**
 * Encaixa uma posição no pixel da tela mais próximo. Arredondar para o pixel do jogo, que é maior,
 * faz quem corre andar 2, 3, 2, 3 pixels por quadro, e isso parece travadinha.
 */
export const snap = (value: number): number => Math.round(value * density) / density;
