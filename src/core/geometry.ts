export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Meio da área em comum: é onde aparecem as faíscas do golpe. */
export function contactPoint(a: Rect, b: Rect): { x: number; y: number } {
  const middle = (a1: number, a2: number, b1: number, b2: number) => (Math.max(a1, b1) + Math.min(a2, b2)) / 2;
  return {
    x: middle(a.x, a.x + a.width, b.x, b.x + b.width),
    y: middle(a.y, a.y + a.height, b.y, b.y + b.height),
  };
}

/** Caixa de um corpo a partir da posição dos pés. */
export function bodyRect(x: number, y: number, width: number, height: number): Rect {
  return { x: x - width / 2, y: y - height, width, height };
}
