import { cameraConfig } from '../data';

/** Altura sempre igual; a largura acompanha o formato da tela, dentro do limite. */
export function viewSize(screenWidth: number, screenHeight: number): { width: number; height: number } {
  const { minViewWidth, maxViewWidth, viewHeight } = cameraConfig;
  const ideal = Math.round((viewHeight * screenWidth) / Math.max(1, screenHeight));
  return { width: Math.min(maxViewWidth, Math.max(minViewWidth, ideal)), height: viewHeight };
}
