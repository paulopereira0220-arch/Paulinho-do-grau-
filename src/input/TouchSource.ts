import type { TouchConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import type { Action } from './actions';
import type { InputManager } from './InputManager';
import { buttonAt, placeButtons, type PlacedButton } from './touchLayout';

interface StickTouch {
  pointerId: number;
  originX: number;
  originY: number;
  direction: 'left' | 'right' | null;
}

/** Direcional e botões desenhados por cima do jogo. Cada dedo é acompanhado separadamente. */
export class TouchSource {
  private readonly root = document.createElement('div');
  private readonly stickBase = document.createElement('div');
  private readonly stickKnob = document.createElement('div');
  private readonly buttonElements = new Map<Action, HTMLElement>();
  private buttons: PlacedButton[] = [];
  private stick: StickTouch | null = null;
  private readonly fingers = new Map<number, Action | null>();
  private enabled: ReadonlySet<Action> = new Set();
  private active = false;
  private paused = false;
  private dimensionalReady = false;
  private canHeal = false;
  private canGrab = true;
  private canShoot = true;

  constructor(
    parent: HTMLElement,
    private readonly config: TouchConfig,
    private readonly input: InputManager,
    bus: EventBus,
  ) {
    this.root.className = 'touch';
    this.root.style.setProperty('--touch-opacity', String(config.opacity));
    this.stickBase.className = 'touch-stick';
    this.stickBase.innerHTML = '<i></i><i></i>';
    this.stickKnob.className = 'touch-knob';
    for (const [element, size] of [
      [this.stickBase, config.stick.radius * 2],
      [this.stickKnob, config.stick.knobSize],
    ] as const) {
      element.style.width = element.style.height = `${size}px`;
    }
    this.root.append(this.stickBase, this.stickKnob);
    parent.append(this.root);

    this.root.addEventListener('pointerdown', (event) => this.onDown(event));
    this.root.addEventListener('pointermove', (event) => this.onMove(event));
    for (const type of ['pointerup', 'pointercancel'] as const) {
      this.root.addEventListener(type, (event) => this.onUp(event));
    }

    // Tocar em qualquer lugar traz os botões de volta depois de usar teclado ou controle.
    window.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType === 'touch') input.setDevice('touch');
      },
      { capture: true },
    );
    window.addEventListener('resize', () => this.layout());
    bus.on('input:device', () => this.refreshVisibility());
    bus.on('input:enabled', ({ actions }) => {
      this.enabled = new Set(actions);
      this.layout();
    });
    bus.on('player:vitals', ({ fervor, dimensionalCost, flasks, potions, health, maxHealth }) => {
      this.canHeal = flasks + potions > 0 && health < maxHealth;
      this.dimensionalReady = fervor >= dimensionalCost;
      this.refreshReady();
    });
    bus.on('player:waits', ({ grab, shoot }) => {
      const [hand, arrow] = [grab.left <= 0, shoot.left <= 0];
      if (hand === this.canGrab && arrow === this.canShoot) return;
      this.canGrab = hand;
      this.canShoot = arrow;
      this.refreshReady();
    });
    bus.on('player:denied', () => {
      const button = this.buttonElements.get('dimensional');
      button?.classList.remove('is-denied');
      void button?.offsetWidth; // reinicia a animação
      button?.classList.add('is-denied');
    });
    bus.on('pause:changed', ({ paused }) => {
      this.paused = paused;
      this.refreshVisibility();
    });
  }

  /** Ligado só durante o jogo; nos menus os botões somem. */
  setActive(active: boolean): void {
    this.active = active;
    this.reset();
    this.layout();
    this.refreshVisibility();
  }

  private refreshVisibility(): void {
    const visible = this.active && !this.paused && this.input.device === 'touch';
    this.root.classList.toggle('is-visible', visible);
    if (!visible) this.reset();
  }

  private layout(): void {
    const style = getComputedStyle(this.root);
    const safe = {
      left: parseFloat(style.paddingLeft) || 0,
      right: parseFloat(style.paddingRight) || 0,
      bottom: parseFloat(style.paddingBottom) || 0,
    };
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.buttons = placeButtons(this.config, width, height, safe, this.enabled);

    for (const element of this.buttonElements.values()) element.remove();
    this.buttonElements.clear();
    for (const button of this.buttons) {
      const element = document.createElement('div');
      element.className = `touch-button touch-${button.action}`;
      element.dataset.action = button.action;
      element.textContent = button.label;
      element.style.width = element.style.height = `${button.size}px`;
      this.moveTo(element, button.x, button.y);
      this.buttonElements.set(button.action, element);
      this.root.append(element);
    }
    this.refreshReady();
    if (!this.stick) this.restStick(safe.left, safe.bottom, height);
  }

  /** O botão do Corte brilha quando há fervor; os de cura e agarrão apagam quando não adianta usar. */
  private refreshReady(): void {
    this.buttonElements.get('dimensional')?.classList.toggle('is-ready', this.dimensionalReady);
    this.buttonElements.get('heal')?.classList.toggle('is-empty', !this.canHeal);
    this.buttonElements.get('grab')?.classList.toggle('is-empty', !this.canGrab);
    this.buttonElements.get('shoot')?.classList.toggle('is-empty', !this.canShoot);
  }

  private restStick(safeLeft: number, safeBottom: number, height: number): void {
    const x = safeLeft + this.config.stick.restX;
    const y = height - safeBottom - this.config.stick.restY;
    this.moveTo(this.stickBase, x, y);
    this.moveTo(this.stickKnob, x, y);
  }

  private moveTo(element: HTMLElement, x: number, y: number): void {
    element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  private onDown(event: PointerEvent): void {
    event.preventDefault();
    this.root.setPointerCapture(event.pointerId);
    const inStickZone = event.clientX < (window.innerWidth * this.config.stick.zoneWidthPercent) / 100;
    if (inStickZone) {
      if (this.stick) return;
      // O direcional nasce onde o dedo encosta: não é preciso mirar nele.
      this.stick = { pointerId: event.pointerId, originX: event.clientX, originY: event.clientY, direction: null };
      this.stickBase.classList.add('is-down');
      this.moveTo(this.stickBase, event.clientX, event.clientY);
      this.moveTo(this.stickKnob, event.clientX, event.clientY);
      return;
    }
    this.fingers.set(event.pointerId, null);
    this.slideFinger(event);
  }

  private onMove(event: PointerEvent): void {
    if (this.stick?.pointerId === event.pointerId) this.moveStick(this.stick, event.clientX, event.clientY);
    else if (this.fingers.has(event.pointerId)) this.slideFinger(event);
  }

  private onUp(event: PointerEvent): void {
    if (this.stick?.pointerId === event.pointerId) {
      this.setDirection(this.stick, null);
      this.stick = null;
      this.stickBase.classList.remove('is-down');
      this.layout();
      return;
    }
    const action = this.fingers.get(event.pointerId);
    if (action) this.releaseButton(action, event.pointerId);
    this.fingers.delete(event.pointerId);
  }

  private moveStick(stick: StickTouch, x: number, y: number): void {
    const { radius, deadZone } = this.config.stick;
    // Se o dedo vai longe demais, a base acompanha. Assim a virada de direção é sempre imediata.
    const dx = x - stick.originX;
    if (Math.abs(dx) > radius) stick.originX = x - Math.sign(dx) * radius;
    const offsetX = x - stick.originX;
    const limitY = Math.sqrt(Math.max(0, radius * radius - offsetX * offsetX));
    const offsetY = Math.max(-limitY, Math.min(limitY, y - stick.originY));
    this.moveTo(this.stickBase, stick.originX, stick.originY);
    this.moveTo(this.stickKnob, stick.originX + offsetX, stick.originY + offsetY);
    this.setDirection(stick, Math.abs(offsetX) < deadZone ? null : offsetX < 0 ? 'left' : 'right');
  }

  private setDirection(stick: StickTouch, direction: 'left' | 'right' | null): void {
    if (stick.direction === direction) return;
    if (stick.direction) this.input.release(stick.direction, 'touch:stick');
    stick.direction = direction;
    if (direction) this.input.press(direction, 'touch:stick');
  }

  private slideFinger(event: PointerEvent): void {
    const previous = this.fingers.get(event.pointerId) ?? null;
    const next = buttonAt(this.buttons, event.clientX, event.clientY, this.config.hitAreaScale);
    if (next === previous) return;
    if (previous) this.releaseButton(previous, event.pointerId);
    this.fingers.set(event.pointerId, next);
    if (next) {
      this.input.press(next, `touch:${event.pointerId}`);
      this.buttonElements.get(next)?.classList.add('is-down');
    }
  }

  private releaseButton(action: Action, pointerId: number): void {
    this.input.release(action, `touch:${pointerId}`);
    this.buttonElements.get(action)?.classList.remove('is-down');
  }

  private reset(): void {
    if (this.stick) this.setDirection(this.stick, null);
    this.stick = null;
    this.stickBase.classList.remove('is-down');
    for (const [pointerId, action] of this.fingers) if (action) this.releaseButton(action, pointerId);
    this.fingers.clear();
  }
}
