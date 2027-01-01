import type { TouchConfig } from '../data';
import type { Action } from './actions';

export interface PlacedButton {
  action: Action;
  label: string;
  x: number;
  y: number;
  size: number;
}

export interface SafeArea {
  left: number;
  right: number;
  bottom: number;
}

/** Transforma a distância das bordas em posição na tela, já fora do entalhe da câmera. */
export function placeButtons(
  config: TouchConfig,
  width: number,
  height: number,
  safe: SafeArea,
  enabled: ReadonlySet<Action>,
): PlacedButton[] {
  return config.buttons
    .filter((button) => enabled.has(button.action))
    .map(({ action, label, right, bottom, size }) => ({
      action,
      label,
      size,
      x: width - safe.right - right,
      y: height - safe.bottom - bottom,
    }));
}

/** Botão sob o dedo. A área aceita é maior que o desenho; se duas se encostam, vence a mais próxima. */
export function buttonAt(buttons: readonly PlacedButton[], x: number, y: number, hitAreaScale: number): Action | null {
  let best: Action | null = null;
  let bestDistance = hitAreaScale;
  for (const button of buttons) {
    const distance = Math.hypot(x - button.x, y - button.y) / (button.size / 2);
    if (distance <= bestDistance) {
      best = button.action;
      bestDistance = distance;
    }
  }
  return best;
}
