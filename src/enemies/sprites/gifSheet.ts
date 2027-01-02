import type Phaser from 'phaser';

// Folhas feitas dos GIFs do dono: os quadros vão recortados, e cada animação é a lista dos recortes que usa.

export interface GifSheet {
  /** Lugar na folha (x, y, largura, altura) e distância do canto do recorte até os pés (esquerda, topo). */
  cells: number[][];
  anims: Record<string, number[]>;
}

/** O quadro em que todos os recortes cabem, e onde ficam os pés dentro dele. */
export interface GifFrame {
  width: number;
  height: number;
  feet: { x: number; y: number };
}

export function gifFrame({ cells }: GifSheet): GifFrame {
  const left = Math.min(...cells.map(([, , , , x]) => x!));
  const top = Math.min(...cells.map(([, , , , , y]) => y!));
  const right = Math.max(...cells.map(([, , w, , x]) => x! + w!));
  const bottom = Math.max(...cells.map(([, , , h, , y]) => y! + h!));
  return { width: right - left, height: bottom - top, feet: { x: -left, y: -top } };
}

/** Recorta a textura em quadros com nome: "walk-3". */
export function addGifFrames(texture: Phaser.Textures.Texture, sheet: GifSheet, frame: GifFrame): void {
  const { width, height, feet } = frame;
  for (const [name, list] of Object.entries(sheet.anims))
    list.forEach((index, i) => {
      const [x, y, w, h, left, top] = sheet.cells[index] as [number, number, number, number, number, number];
      texture.add(`${name}-${i}`, 0, x, y, w, h)!.setTrim(width, height, feet.x + left, feet.y + top, w, h);
    });
}

/** Quadro da animação em `progress`, de 0 a 1. Depois do fim, fica no último. */
export function gifOnce({ anims }: GifSheet, name: string, progress: number): string {
  const count = anims[name]!.length;
  return `${name}-${Math.max(0, Math.min(count - 1, Math.floor(progress * count + 1e-6)))}`;
}

/** Quadro da animação que se repete. */
export function gifLoop({ anims }: GifSheet, name: string, time: number, fps: number): string {
  return `${name}-${Math.floor(time * fps) % anims[name]!.length}`;
}
