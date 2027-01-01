import type Phaser from 'phaser';
import { TILE_SIZE } from './roomData';

// Arte provisória desenhada por código. Para usar um sprite final, basta carregar
// uma imagem com a mesma chave; o resto do jogo não muda.
export const TEXTURES = {
  player: 'player-block',
  tiles: 'tiles',
  wall: 'wall',
  sky: 'bg-sky',
  far: 'bg-far',
  near: 'bg-near',
} as const;

/** Posição de cada desenho na imagem de tiles. */
export const TILE_FRAMES = { ground: 0, wall: 1 } as const;

const COLORS = {
  skyTop: '#22304a',
  skyBottom: '#5a7690',
  moon: '#c9dbe6',
  far: '#3f5871',
  near: '#2c4059',
  wall: '#121826',
  wallMark: '#1b2436',
  edge: '#7f9cb5',
  edgeShade: '#3a4d66',
  coat: '#15131a',
  rim: '#9cc3dd',
  chest: '#a01414',
  skin: '#d9a866',
  fur: '#4a4f45',
};

function paint(
  textures: Phaser.Textures.TextureManager,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (textures.exists(key)) return; // Já criada, ou um sprite final carregado antes com a mesma chave.
  const texture = textures.createCanvas(key, width, height);
  if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
  draw(texture.context);
  texture.refresh();
}

function rects(ctx: CanvasRenderingContext2D, color: string, list: [number, number, number, number][]): void {
  ctx.fillStyle = color;
  for (const [x, y, w, h] of list) ctx.fillRect(x, y, w, h);
}

/** Arco gótico vazado: recorta a passagem em uma parede já pintada. */
function carveArch(ctx: CanvasRenderingContext2D, x: number, width: number, top: number, bottom: number): void {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x, top + width * 0.8);
  ctx.quadraticCurveTo(x + width * 0.06, top + width * 0.28, x + width / 2, top);
  ctx.quadraticCurveTo(x + width * 0.94, top + width * 0.28, x + width, top + width * 0.8);
  ctx.lineTo(x + width, bottom);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function paintWall(ctx: CanvasRenderingContext2D, x: number): void {
  rects(ctx, COLORS.wall, [[x, 0, TILE_SIZE, TILE_SIZE]]);
  rects(ctx, COLORS.wallMark, [
    [x, 7, TILE_SIZE, 1],
    [x, 15, TILE_SIZE, 1],
    [x + 5, 0, 1, 7],
    [x + 12, 8, 1, 7],
  ]);
}

export function createPlaceholderTextures(textures: Phaser.Textures.TextureManager): void {
  paint(textures, TEXTURES.wall, TILE_SIZE, TILE_SIZE, (ctx) => paintWall(ctx, 0));

  paint(textures, TEXTURES.tiles, TILE_SIZE * 2, TILE_SIZE, (ctx) => {
    paintWall(ctx, 0);
    rects(ctx, COLORS.edgeShade, [[0, 0, TILE_SIZE, 4]]);
    rects(ctx, COLORS.edge, [[0, 0, TILE_SIZE, 2]]);
    paintWall(ctx, TILE_SIZE);
  });

  paint(textures, TEXTURES.sky, 800, 360, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 360);
    gradient.addColorStop(0, COLORS.skyTop);
    gradient.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 800, 360);
    ctx.fillStyle = COLORS.moon;
    ctx.globalAlpha = 0.14;
    for (const radius of [74, 54]) {
      ctx.beginPath();
      ctx.arc(520, 110, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(520, 110, 36, 0, Math.PI * 2);
    ctx.fill();
  });

  // As duas camadas se repetem lado a lado sem emenda.
  paint(textures, TEXTURES.far, 400, 360, (ctx) => {
    rects(ctx, COLORS.far, [[0, 130, 400, 230]]);
    for (const [x, width, height] of [
      [40, 34, 90],
      [170, 46, 125],
      [300, 30, 70],
    ] as const) {
      ctx.fillStyle = COLORS.far;
      ctx.beginPath();
      ctx.moveTo(x - 5, 132);
      ctx.lineTo(x + width / 2, 132 - height);
      ctx.lineTo(x + width + 5, 132);
      ctx.fill();
    }
    for (let x = 12; x < 400; x += 50) carveArch(ctx, x, 26, 165, 260);
  });
  paint(textures, TEXTURES.near, 320, 360, (ctx) => {
    rects(ctx, COLORS.near, [[0, 0, 320, 360]]);
    for (let x = 22; x < 320; x += 160) carveArch(ctx, x, 116, 52, 360);
    rects(ctx, COLORS.near, [[0, 250, 320, 5]]);
    for (let x = 0; x < 320; x += 10) rects(ctx, COLORS.near, [[x, 255, 2, 105]]);
  });

  // O bloco da Etapa 1. O Paulinho de verdade entra na Etapa 2.
  paint(textures, TEXTURES.player, 30, 54, (ctx) => {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = COLORS.rim;
      ctx.lineWidth = 5;
      const horn = () => {
        ctx.beginPath();
        ctx.moveTo(15 + side * 5, 16);
        ctx.quadraticCurveTo(15 + side * 13, 11, 15 + side * 9, 2);
        ctx.stroke();
      };
      horn();
      ctx.strokeStyle = COLORS.coat;
      ctx.lineWidth = 3;
      horn();
    }
    rects(ctx, COLORS.rim, [[3, 13, 24, 41]]);
    rects(ctx, COLORS.coat, [[4, 14, 22, 40]]);
    rects(ctx, COLORS.skin, [[11, 18, 13, 7]]);
    rects(ctx, COLORS.coat, [
      [14, 20, 2, 3],
      [20, 20, 2, 3],
    ]);
    rects(ctx, COLORS.fur, [[4, 27, 22, 5]]);
    rects(ctx, COLORS.chest, [[11, 32, 10, 11]]);
  });
}
