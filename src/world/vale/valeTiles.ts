/** Linhas da folha de pedras do Vale: 16 bordas, sombra, breu e a franja que pende. Colunas: pedaços do desenho grande. */
export const VALE_TILES = { shade: 16, deep: 17, fringe: 18, columns: 32 } as const;
const PIECES = { x: 8, y: 4 } as const;

/** Que pedaço do desenho grande cabe nesta posição da sala. */
export const valePiece = (x: number, y: number): number => (x % PIECES.x) + (y % PIECES.y) * PIECES.x;
