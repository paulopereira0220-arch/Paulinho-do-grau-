/** Lado da imagem das correntes, em pontos. */
export const CHAINS_SIZE = 600;

/** As seis correntes, da ponta até o cadeado. */
const ARMS = [
  [0, 112, 276, 248],
  [600, 100, 334, 268],
  [0, 306, 262, 345],
  [600, 298, 346, 345],
  [0, 478, 250, 318],
  [600, 455, 350, 282],
] as const;
const CHUNKS = 4;
const LOCK = { left: 243, right: 357, top: 212, bottom: 378 };
/** Rachadura em zigue-zague que parte o cadeado ao meio. */
const crackAt = (y: number): number => 300 + (Math.abs(((y / 17) % 2) - 1) - 0.5) * 30;

export interface ChainPiece {
  image: HTMLCanvasElement;
  /** Canto e centro dentro da imagem original. */
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  isLock: boolean;
}

/** A que pedaço pertence um ponto: as duas metades do cadeado e cada corrente em quatro. */
function pieceAt(x: number, y: number): number {
  if (x > LOCK.left && x < LOCK.right && y > LOCK.top && y < LOCK.bottom) return x < crackAt(y) ? 0 : 1;
  let best = Infinity;
  let piece = 0;
  ARMS.forEach(([x1, y1, x2, y2], arm) => {
    const [dx, dy] = [x2 - x1, y2 - y1];
    const t = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
    const distance = Math.hypot(x - x1 - dx * t, y - y1 - dy * t);
    if (distance >= best) return;
    best = distance;
    piece = 2 + arm * CHUNKS + Math.min(CHUNKS - 1, Math.floor(t * CHUNKS));
  });
  return piece;
}

/** Corta o desenho das correntes em pedaços, sem perder nenhum pixel. */
export function breakChains(source: CanvasImageSource): ChainPiece[] {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = CHAINS_SIZE;
  const context = sheet.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, CHAINS_SIZE, CHAINS_SIZE);
  const { data } = context.getImageData(0, 0, CHAINS_SIZE, CHAINS_SIZE);
  const boxes = Array.from({ length: 2 + ARMS.length * CHUNKS }, () => ({ x0: 1e9, y0: 1e9, x1: -1, y1: -1 }));
  const owner = new Uint8Array(CHAINS_SIZE * CHAINS_SIZE);
  for (let y = 0; y < CHAINS_SIZE; y++) {
    for (let x = 0; x < CHAINS_SIZE; x++) {
      const at = y * CHAINS_SIZE + x;
      if (!data[at * 4 + 3]) continue;
      const box = boxes[(owner[at] = pieceAt(x, y))]!;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y);
    }
  }
  return boxes.flatMap(({ x0, y0, x1, y1 }, id) => {
    if (x1 < 0) return [];
    const image = document.createElement('canvas');
    image.width = x1 - x0 + 1;
    image.height = y1 - y0 + 1;
    const target = image.getContext('2d')!;
    const pixels = target.createImageData(image.width, image.height);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const at = y * CHAINS_SIZE + x;
        if (owner[at] !== id) continue;
        const to = ((y - y0) * image.width + x - x0) * 4;
        for (let i = 0; i < 4; i++) pixels.data[to + i] = data[at * 4 + i]!;
      }
    }
    target.putImageData(pixels, 0, 0);
    return [{ image, x: x0, y: y0, centerX: (x0 + x1) / 2, centerY: (y0 + y1) / 2, isLock: id < 2 }];
  });
}
