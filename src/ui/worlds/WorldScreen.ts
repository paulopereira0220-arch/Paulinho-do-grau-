import { worldsConfig, type WorldConfig } from '../../data';
import type { Action } from '../../input/actions';
import type { EventBus } from '../../services/EventBus';
import { isWorldOpen } from '../../world/worlds';
import { el } from '../dom';
import blood from './images/blood.webp';
import chains from './images/chains.webp';
import fly from './images/fly.webp';
import inferno from './images/inferno.webp';
import sulfur from './images/sulfur.webp';

const EMBLEMS: Record<WorldConfig['emblem'], string> = { blood, sulfur, fly, inferno };
/** Tempo do clarão do emblema antes de o mundo abrir. */
const ENTER_MS = 550;

/** Escolha de mundo: os fechados ficam acorrentados até o chefe do mundo anterior morrer. */
export class WorldScreen {
  private readonly message = el('p', 'worlds-message');
  private readonly list = el('div', 'worlds-list');
  private readonly back = el('button', 'worlds-back', 'Voltar');
  readonly element = el(
    'div',
    'worlds',
    el('h2', 'worlds-title', 'Escolha o mundo'),
    this.list,
    this.message,
    this.back,
  );
  private onPick: () => void = () => undefined;
  private entering = false;

  constructor(
    private readonly bus: EventBus,
    private readonly onBack: () => void,
  ) {
    this.element.hidden = true;
    this.back.type = 'button';
    this.back.addEventListener('click', () => this.leave());
  }

  /** `flags` são as marcas do save que vai ser jogado. */
  open(flags: readonly string[], onPick: () => void): void {
    this.onPick = onPick;
    this.entering = false;
    this.message.textContent = '';
    this.list.replaceChildren(...worldsConfig.map((world, index) => this.emblem(world, index, flags)));
    this.element.hidden = false;
  }

  close(): void {
    this.element.hidden = true;
  }

  handle(action: Action): void {
    const buttons = [...this.list.querySelectorAll('button'), this.back];
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (action === 'jump' || action === 'attack') buttons[Math.max(0, index)]?.click();
    else if (action === 'right' || action === 'down') buttons[(index + 1) % buttons.length]?.focus();
    else if (action === 'left' || action === 'up' || action === 'interact') {
      buttons.at(index <= 0 ? -1 : index - 1)?.focus();
    } else if (action === 'pause') this.leave();
  }

  private leave(): void {
    if (!this.entering) this.onBack();
  }

  private emblem(world: WorldConfig, index: number, flags: readonly string[]): HTMLElement {
    const open = isWorldOpen(world, flags);
    const picture = el('img', 'world-picture');
    picture.src = EMBLEMS[world.emblem];
    picture.alt = '';
    const button = el('button', `world world-${world.emblem}`, picture, el('span', 'world-name', world.name));
    button.type = 'button';
    button.style.setProperty('--index', `${index}`);
    if (!open) {
      const lock = el('img', 'world-chains');
      lock.src = chains;
      lock.alt = '';
      button.append(lock);
      button.classList.add('is-locked');
      button.setAttribute('aria-label', `${world.name} (bloqueado)`);
    }
    button.addEventListener('click', () => {
      if (this.entering) return;
      if (open && world.ready) this.enter(button);
      else this.refuse(button, open ? 'Este mundo ainda está sendo criado' : this.condition(world));
    });
    return button;
  }

  private condition({ opensAfter }: WorldConfig): string {
    const previous = worldsConfig.find(({ id }) => id === opensAfter);
    return `Mate o chefe final do mundo ${previous?.name} para quebrar as correntes`;
  }

  private refuse(button: HTMLElement, text: string): void {
    this.bus.emit('world:refused');
    this.message.textContent = text;
    for (const element of [button, this.message]) {
      element.classList.remove('is-refused');
      void element.offsetWidth; // reinicia a animação
      element.classList.add('is-refused');
    }
  }

  private enter(button: HTMLElement): void {
    this.entering = true;
    this.bus.emit('world:entered');
    button.classList.add('is-entering');
    this.list.classList.add('is-leaving');
    window.setTimeout(() => {
      this.list.classList.remove('is-leaving');
      this.onPick();
    }, ENTER_MS);
  }
}
