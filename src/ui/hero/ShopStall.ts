import { merchantConfig, type MerchantMood, type SwordConfig } from '../../data';
import { el } from '../dom';
import back from './images/stall/back.webp';
import blink from './images/stall/blink.webp';
import crow from './images/stall/crow.webp';
import flame from './images/stall/flame.webp';
import front from './images/stall/front.webp';
import gripBack from './images/stall/grip-back.webp';
import gripFront from './images/stall/grip-front.webp';
import hands from './images/stall/hands.webp';
import lantern from './images/stall/lantern.webp';
import laugh from './images/stall/laugh.webp';
import merchant from './images/stall/merchant.webp';
import pay from './images/stall/pay.webp';
import { SwordPicture } from './SwordPicture';

/** Pavios das velas do balcão e das prateleiras: lugar na cena (1000 x 470) e tamanho da chama. */
const WICKS = [
  [26.5, 201, 1],
  [50.5, 189, 1.05],
  [72.5, 221, 0.9],
  [505.5, 95, 0.55],
  [626.5, 85, 0.6],
  [614.5, 101, 0.5],
  [526.5, 151, 0.55],
] as const;
/** Lanternas penduradas: o meio de cada uma. */
const LANTERNS = [54, 478] as const;
/** Quadros do corvo: parado, piscando, olhando para trás e grasnando. */
const CROW = { still: 0, blink: 1, back: 2, caw: 3 };
const LETTER_TIME = 0.032;
const IDLE_TIME = 9;

/** A barraca do Seu Nonato. Só desenho: velas, lanternas, corvo, a fala dele e as mãos do Paulinho. */
export class ShopStall {
  readonly element: HTMLElement;
  /** As mãos ficam em uma camada à parte, na frente das coisas à venda. */
  readonly hands: HTMLElement;
  private readonly speech = el('p', 'stall-speech');
  private readonly spoken = el('span', '');
  private readonly blink = picture(blink, 'stall-face');
  private readonly laugh = picture(laugh, 'stall-face');
  private readonly crow = el('i', 'stall-crow');
  private readonly pay = picture(pay, 'stall-pay');
  private readonly sword = new SwordPicture('shadow');
  private readonly grip = el(
    'div',
    'stall-grip',
    picture(gripBack, ''),
    el('div', 'stall-blade', this.sword.element),
    picture(gripFront, ''),
  );
  private readonly last = new Map<MerchantMood, number>();
  private line = '';
  private letters = 0;
  private spokenAt = 0;
  private laughUntil = 0;
  private now = 0;

  constructor() {
    this.speech.append(el('b', '', merchantConfig.name), this.spoken);
    this.crow.style.backgroundImage = `url(${crow})`;
    this.element = el(
      'div',
      'stall',
      picture(back, 'stall-layer'),
      ...WICKS.slice(3).map(([x, y, size], i) => flameAt(x, y, size, i + 3)),
      ...LANTERNS.map((x, i) => hanging(x, i)),
      el('div', 'stall-merchant', picture(merchant, 'stall-layer'), this.blink, this.laugh),
      this.crow,
      picture(front, 'stall-layer'),
      picture(hands, 'stall-layer'),
      ...WICKS.slice(0, 3).map(([x, y, size], i) => flameAt(x, y, size, i)),
      el('i', 'stall-glow'),
      this.speech,
    );
    this.hands = el('div', 'stall-hands', this.pay, this.grip);
    for (const hand of [this.pay, this.grip])
      hand.addEventListener('animationend', () => hand.classList.remove('is-out'));
  }

  /** Ele fala uma frase desse assunto, sem repetir a última. */
  say(mood: MerchantMood): void {
    const lines = merchantConfig[mood];
    const before = this.last.get(mood) ?? -1;
    const next = before < 0 ? Math.floor(Math.random() * lines.length) : (before + 1) % lines.length;
    this.last.set(mood, next);
    this.line = lines[next]!;
    this.letters = 0;
    this.spokenAt = this.now;
    if (mood === 'bought') this.laughUntil = this.now + 1.6;
  }

  /** A mão do Paulinho entrega a moeda. */
  takeCoin(): void {
    show(this.pay);
  }

  /** E a outra levanta a espada que acabou de ser equipada. */
  raise(sword: SwordConfig): void {
    this.sword.show(sword);
    this.grip.style.setProperty('--tone', sword.colors.main);
    show(this.grip);
  }

  paint(time: number): void {
    this.now = time;
    const letters = Math.min(this.line.length, Math.floor((time - this.spokenAt) / LETTER_TIME));
    if (letters !== this.letters) {
      this.letters = letters;
      this.spoken.textContent = this.line.slice(0, letters);
    }
    const isTalking = letters < this.line.length;
    const opens = time < this.laughUntil ? Math.floor(time * 9) % 3 > 0 : isTalking && Math.floor(time * 8) % 2 === 0;
    this.laugh.hidden = !opens;
    this.blink.hidden = opens || time % 4.3 > 0.16;
    this.crow.style.setProperty('--frame', `${this.crowFrame(time)}`);
    if (this.grip.classList.contains('is-out')) this.sword.paint(time);
    if (time - this.spokenAt > IDLE_TIME) this.say('idle');
  }

  private crowFrame(time: number): number {
    if (time < this.laughUntil) return Math.floor(time * 6) % 2 ? CROW.caw : CROW.still;
    const turn = time % 11;
    if (turn > 7 && turn < 9.2) return CROW.back;
    return time % 3.1 < 0.14 ? CROW.blink : CROW.still;
  }
}

function picture(source: string, name: string): HTMLImageElement {
  const image = el('img', name);
  image.src = source;
  image.alt = '';
  return image;
}

function flameAt(x: number, y: number, size: number, index: number): HTMLElement {
  const fire = el('i', 'stall-flame');
  fire.style.backgroundImage = `url(${flame})`;
  for (const [name, value] of Object.entries({ x, y, size, index })) fire.style.setProperty(`--${name}`, `${value}`);
  return fire;
}

function hanging(x: number, index: number): HTMLElement {
  const element = el('div', 'stall-lantern', el('i', 'stall-halo'), picture(lantern, ''));
  element.style.setProperty('--x', `${x}`);
  element.style.setProperty('--index', `${index}`);
  return element;
}

function show(hand: HTMLElement): void {
  hand.classList.remove('is-out');
  void hand.offsetWidth; // reinicia a animação
  hand.classList.add('is-out');
}
