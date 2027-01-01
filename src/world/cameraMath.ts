/** Posição da câmera em um eixo. Sala menor que a tela fica centralizada. */
export function clampScroll(scroll: number, viewSize: number, roomSize: number): number {
  if (roomSize <= viewSize) return Math.round((roomSize - viewSize) / 2);
  return Math.min(roomSize - viewSize, Math.max(0, scroll));
}

/** Aproximação suave que dá o mesmo resultado em qualquer taxa de quadros. */
export function smooth(current: number, target: number, timeConstant: number, dt: number): number {
  return target + (current - target) * Math.exp(-dt / timeConstant);
}
