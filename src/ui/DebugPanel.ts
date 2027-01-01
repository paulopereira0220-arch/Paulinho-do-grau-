import type { Services } from '../services';
import { el } from './dom';

/** Menu de debug, aberto com ?debug=1 no link. Tudo por toque. */
export class DebugPanel {
  readonly element: HTMLElement;
  private readonly stats = el('p', 'debug-stats', '—');
  private readonly output = el('p', 'debug-output');
  private nextRefresh = 0;

  constructor(
    private readonly services: Services,
    onTeleport: (roomId: string) => void,
  ) {
    const { bus, router, state, vitals, armory, blessings } = services;
    const body = el(
      'div',
      'debug-body',
      this.toggle('Mostrar caixas de colisão', (visible) => bus.emit('debug:hitboxes', { visible })),
      this.toggle('Mostrar todos os botões', (visible) => bus.emit('debug:all-buttons', { visible })),
      this.toggle('Liberar habilidades', (on) => (state.debugAllAbilities = on)),
      this.toggle('Invencível', (on) => (vitals.debugInvincible = on)),
      this.button('Encher fervor', () => vitals.gainFervor(vitals.fervor.max)),
      this.button('Ganhar 5.000 moedas', () => armory.grant(5000)),
      this.button('Escolher bênção', () => blessings.offer(null)),
      el('div', 'debug-row', 'Ir para:', ...router.roomIds.map((id) => this.button(id, () => onTeleport(id)))),
      this.button('Copiar último erro', () => void this.copyError()),
      this.output,
    );
    body.hidden = true;
    this.element = el(
      'aside',
      'debug',
      el(
        'div',
        'debug-row',
        this.button('Debug', () => (body.hidden = !body.hidden)),
        this.stats,
      ),
      body,
    );
    bus.on('debug:stats', ({ fps, state, invulnerable, x, y, room, enemies }) => {
      // Atualizar o texto a cada quadro custaria desempenho e seria ilegível.
      if (performance.now() < this.nextRefresh) return;
      this.nextRefresh = performance.now() + 150;
      this.stats.textContent = `${Math.round(fps)} qps · ${room} · ${state}${invulnerable ? '*' : ''} · ${enemies} inimigos · ${Math.round(x)},${Math.round(y)}`;
    });
  }

  private button(label: string, onClick: () => void): HTMLButtonElement {
    const button = el('button', 'debug-button', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      button.blur();
      onClick();
    });
    return button;
  }

  private toggle(label: string, onChange: (on: boolean) => void): HTMLButtonElement {
    let on = false;
    const button = this.button(`☐ ${label}`, () => {
      on = !on;
      button.textContent = `${on ? '☑' : '☐'} ${label}`;
      onChange(on);
    });
    return button;
  }

  private async copyError(): Promise<void> {
    const text = this.services.errors.last;
    if (!text) {
      this.output.textContent = 'Nenhum erro até agora.';
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      this.output.textContent = 'Erro copiado. É só colar na conversa.';
    } catch {
      // Sem permissão para copiar: mostra o texto para copiar com o dedo.
      this.output.textContent = text;
    }
  }
}
