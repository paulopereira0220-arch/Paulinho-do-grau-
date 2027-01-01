/** Guarda o último erro, para ser copiado pelo menu de debug. */
export class ErrorLog {
  private text: string | null = null;

  constructor(target: Window) {
    target.addEventListener('error', (event) => this.record(event.error ?? event.message));
    target.addEventListener('unhandledrejection', (event) => this.record(event.reason));
  }

  get last(): string | null {
    return this.text;
  }

  record(error: unknown): void {
    const details = error instanceof Error ? (error.stack ?? error.message) : String(error);
    this.text = `Versão ${__APP_VERSION__} (${__APP_BUILD__})\n${new Date().toISOString()}\n${details}`;
  }
}
