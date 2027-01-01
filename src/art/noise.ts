/** Sorteio com semente: o cenário é sempre o mesmo. */
export function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Número de 0 a 1 fixo para cada ponto. */
export function grain(x: number, y: number, seed = 0): number {
  let h = Math.imul(Math.round(x) + 374761, 668265263) ^ Math.imul(Math.round(y) + 91193, 1274126177) ^ (seed * 69069);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** Manchas suaves de 0 a 1. Com `wrap`, a imagem se repete sem emenda a cada `wrap` células. */
export function patches(x: number, y: number, seed = 0, wrap = 0): number {
  const [cx, cy] = [Math.floor(x), Math.floor(y)];
  const [tx, ty] = [ease(x - cx), ease(y - cy)];
  const at = (gx: number, gy: number) => grain(wrap ? ((gx % wrap) + wrap) % wrap : gx, gy, seed);
  const top = at(cx, cy) + (at(cx + 1, cy) - at(cx, cy)) * tx;
  const bottom = at(cx, cy + 1) + (at(cx + 1, cy + 1) - at(cx, cy + 1)) * tx;
  return top + (bottom - top) * ty;
}
