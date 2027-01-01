import { PixelCanvas } from '../art/PixelCanvas';

/** Lê uma imagem para uma tela de pixels, sem suavizar nem mudar nenhuma cor. */
export async function loadPixels(url: string, width: number, height: number): Promise<PixelCanvas> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
  context.drawImage(image, 0, 0);
  const canvas = new PixelCanvas(width, height);
  canvas.data.set(new Uint32Array(context.getImageData(0, 0, width, height).data.buffer));
  return canvas;
}
