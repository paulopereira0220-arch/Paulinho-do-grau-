/** O iPhone não permite tela cheia pelo navegador; lá, o caminho é instalar na tela inicial. */
export function canUseFullscreen(): boolean {
  return document.fullscreenEnabled === true;
}

export function isFullscreen(): boolean {
  return document.fullscreenElement !== null;
}

export async function toggleFullscreen(): Promise<void> {
  try {
    if (isFullscreen()) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Trava deitado onde o navegador deixa (o tipo padrão ainda não conhece "lock").
    const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
    await orientation.lock?.('landscape');
  } catch {
    // O navegador recusou: o jogo continua normal na janela.
  }
}
