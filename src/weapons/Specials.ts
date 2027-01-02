import type { Combatant, CombatSystem } from '../core/combat/CombatSystem';
import type { Rect } from '../core/geometry';
import type { SwordConfig, SwordId } from '../data';
import type { EventBus } from '../services/EventBus';

/** Tempo em que cada mordida machuca quem encostar. */
const BEAT_TIME = 0.1;
const GRAVITY = 620;
/** Até onde se procura chão embaixo do golpe. */
const FLOOR_SEARCH = { up: 44, down: 120 };
const HOMING_RANGE = 300;
/** Tempo em que as almas giram em volta do Paulinho antes de caçar. */
const HOMING_DELAY = 0.35;
const STORM_REACH = 190;

/** Um pedaço de golpe especial. `x` é o meio e `y` é a base. */
export interface Strike {
  readonly sword: SwordConfig;
  /** Ordem dele no golpe, para o desenho variar. */
  readonly index: number;
  readonly facing: 1 | -1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Negativo = ainda não nasceu. */
  age: number;
  life: number;
  /** Anda junto com o Paulinho. */
  readonly attached: boolean;
  /** Já acertou alguém ou bateu na parede: some. */
  spent: boolean;
  previous: { x: number; y: number };
  struck: Set<Combatant>;
  beat: number;
}

type Touch = (target: Combatant, damage: number) => void;

/** Golpes especiais das espadas da loja. Depois de lançados, continuam sozinhos. */
export class Specials {
  strikes: Strike[] = [];

  constructor(
    private readonly system: CombatSystem,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
    private readonly random: () => number,
  ) {}

  cast(sword: SwordConfig, owner: Combatant, facing: 1 | -1): void {
    const { special } = sword;
    const { count, spacing, every, speed, pattern, life } = special;
    const { x, y } = owner;
    const add = (index: number, place: Partial<Strike>) => {
      const at = { x: place.x ?? x, y: place.y ?? y };
      this.strikes.push({
        ...{ sword, index, facing, vx: 0, vy: 0, age: -index * every, life, attached: false, spent: false, beat: -1 },
        ...place,
        ...at,
        previous: at,
        struck: new Set(),
      });
    };
    /** Só nasce onde há chão. */
    const plant = (index: number, px: number, place: Partial<Strike> = {}) => {
      const floor = this.floorAt(px, y);
      if (floor !== null) add(index, { x: px, y: floor, ...place });
    };
    const pieces = Array.from({ length: count }, (_, index) => index);
    switch (pattern) {
      case 'row':
        for (const i of pieces) plant(i, x + facing * (34 + i * spacing));
        break;
      case 'spread':
        // Um para cada lado, do mais perto ao mais longe.
        for (const i of pieces) {
          const side = i % 2 ? -facing : facing;
          plant(i, x + side * (38 + Math.floor(i / 2) * spacing), { facing: side as 1 | -1 });
        }
        break;
      case 'homing':
        for (const i of pieces) add(i, { x: x + (i - (count - 1) / 2) * 17, y: y - 62 - (i % 2) * 12 });
        break;
      case 'bounce':
        for (const i of pieces) {
          const push = (i / (count - 1) - 0.32) * 1.5;
          add(i, { y: y - 46, vx: facing * push * speed, vy: -210 - this.random() * 90 });
        }
        break;
      case 'bite':
        plant(0, x + facing * spacing);
        break;
      case 'legs':
      case 'reach':
        for (const i of pieces) add(i, { attached: true });
        break;
      case 'runner':
        plant(0, x + facing * 30, { vx: facing * speed });
        break;
      case 'storm': {
        // Primeiro em quem está perto; os que sobram caem no círculo.
        const near = this.rivals(x, STORM_REACH * 2)
          .filter((target) => Math.abs(target.x - x) < STORM_REACH)
          .map((target) => target.x);
        for (const i of pieces) {
          const free = x + facing * (20 + (i / count) * spacing * 1.4);
          plant(i, near.length > 0 ? near[i % near.length]! : free, { life });
        }
        break;
      }
      case 'meteors':
        // `life` é a queda; o acerto vem quando chega ao chão.
        for (const i of pieces) plant(i, x + facing * (44 + i * spacing), { life: life + BEAT_TIME });
        break;
      case 'nova':
        plant(0, x);
        break;
    }
    this.bus.emit('special:cast', { id: sword.id, x, y, facing });
  }

  fixedUpdate(dt: number, owner: Combatant, touch: Touch): void {
    for (const strike of this.strikes) {
      strike.previous = { x: strike.x, y: strike.y };
      const born = strike.age < 0 && strike.age + dt >= 0;
      strike.age += dt;
      if (strike.age < 0) continue;
      if (born) this.bus.emit('special:born', { id: strike.sword.id, x: strike.x, y: strike.y, index: strike.index });
      if (strike.attached) Object.assign(strike, { x: owner.x, y: owner.y });
      else this.move(strike, dt);
      if (!strike.spent) this.hit(strike, owner, touch);
    }
    this.strikes = this.strikes.filter(({ age, life, spent }) => age < life && !spent);
  }

  /** Espaço que o pedaço ocupa agora. */
  areaOf({ sword, x, y, facing }: Pick<Strike, 'sword' | 'x' | 'y' | 'facing'>): Rect {
    const { width, height, pattern } = sword.special;
    if (pattern === 'reach') return { x: facing === 1 ? x : x - width, y: y - height, width, height };
    if (pattern === 'legs') return { x: x - width, y: y - height, width: width * 2, height };
    if (pattern === 'homing' || pattern === 'bounce') return { x: x - width / 2, y: y - height / 2, width, height };
    return { x: x - width / 2, y: y - height, width, height };
  }

  private move(strike: Strike, dt: number): void {
    const { pattern, speed, width } = strike.sword.special;
    if (pattern === 'homing') this.hunt(strike, speed, dt);
    if (pattern === 'bounce') {
      strike.vy += GRAVITY * dt;
      const { x, y } = strike;
      if (strike.vy > 0 && this.solidAt(x, y + strike.vy * dt + 6)) strike.vy *= -0.72;
      if (this.solidAt(x + strike.vx * dt + Math.sign(strike.vx) * 6, y - 4)) strike.vx *= -0.8;
    }
    strike.x += strike.vx * dt;
    strike.y += strike.vy * dt;
    if (pattern !== 'runner') return;
    // Para na parede. Degraus pequenos ele sobe, e no buraco ele cai fora.
    const front = strike.x + Math.sign(strike.vx) * (width / 2 - 12);
    const floor = this.floorAt(strike.x, strike.y);
    // Parede é pedra do joelho à cabeça; uma plataforma só por cima não atrapalha.
    const wall = this.solidAt(front, strike.y - 22) && this.solidAt(front, strike.y - 46);
    if (floor === null || wall) this.finish(strike);
    else strike.y = floor;
  }

  /** As almas giram um pouco e depois vão atrás do inimigo mais perto. Sem ninguém, seguem em frente. */
  private hunt(strike: Strike, speed: number, dt: number): void {
    if (strike.age < HOMING_DELAY) {
      strike.vy = Math.sin(strike.age * 18 + strike.index) * 40;
      return;
    }
    const target =
      this.rivals(strike.x, HOMING_RANGE, strike.y)[strike.index % 2] ??
      this.rivals(strike.x, HOMING_RANGE, strike.y)[0];
    const goal = target
      ? { x: target.x, y: target.hurtbox.y + target.hurtbox.height / 2 }
      : { x: strike.x + strike.facing * 100, y: strike.y + 6 };
    const distance = Math.hypot(goal.x - strike.x, goal.y - strike.y) || 1;
    const turn = Math.min(1, dt * 9);
    strike.vx += (((goal.x - strike.x) / distance) * speed - strike.vx) * turn;
    strike.vy += (((goal.y - strike.y) / distance) * speed - strike.vy) * turn;
  }

  private hit(strike: Strike, owner: Combatant, touch: Touch): void {
    const { special, id } = strike.sword;
    const { pattern, beats, damage, posture, stun } = special;
    const contact = pattern === 'homing' || pattern === 'bounce';
    if (pattern === 'legs' && strike.index > 0) return; // as outras patas são só desenho
    const always = contact || pattern === 'runner';
    const landing = pattern === 'meteors' ? [strike.life - BEAT_TIME] : beats;
    const beat = always ? 0 : landing.findLastIndex((at) => strike.age >= at);
    if (beat < 0 || (!always && strike.age > landing[beat]! + BEAT_TIME)) return;
    if (beat !== strike.beat) {
      strike.beat = beat;
      strike.struck = new Set();
      if (!always) this.bus.emit('special:beat', { id, x: strike.x, y: strike.y, beat, facing: strike.facing });
    }
    if (pattern === 'homing' && strike.age < HOMING_DELAY) return;
    const attack = { damage, posture, windup: 0, active: 0.1, recovery: 0, range: 1, top: 0, height: 1, lunge: 0 };
    const area = this.areaOf(strike);
    const before = strike.struck.size;
    for (const direction of this.pushes(strike)) {
      const half = direction.area ?? area;
      this.system.strike(
        {
          attacker: owner,
          attack: { ...attack, hitStop: 0.03 },
          strength: 'dimensional',
          critical: false,
          direction: direction.side,
          struck: strike.struck,
          onDamaged: (target, amount) => {
            touch(target, amount);
            if (stun > 0) target.root?.(stun);
          },
        },
        half,
      );
    }
    if (contact && strike.struck.size > before) this.finish(strike);
    if (pattern === 'bounce' && strike.age + 1 / 60 >= strike.life) this.finish(strike);
  }

  /** Golpes em volta empurram cada um para o seu lado. */
  private pushes(strike: Strike): { side: 1 | -1; area: Rect | null }[] {
    const { pattern } = strike.sword.special;
    if (pattern !== 'legs' && pattern !== 'nova') return [{ side: strike.facing, area: null }];
    const area = this.areaOf(strike);
    return ([1, -1] as const).map((side) => ({
      side,
      area: { ...area, x: side === 1 ? strike.x : area.x, width: area.width / 2 },
    }));
  }

  private finish(strike: Strike): void {
    strike.spent = true;
    this.bus.emit('special:spent', { id: strike.sword.id, x: strike.x, y: strike.y });
  }

  private rivals(x: number, range: number, y?: number): Combatant[] {
    const distance = (target: Combatant) => Math.hypot(target.x - x, y === undefined ? 0 : target.y - y);
    return this.system
      .rivalsOf('player')
      .filter((target) => distance(target) < range)
      .sort((a, b) => distance(a) - distance(b));
  }

  private floorAt(x: number, y: number): number | null {
    for (let py = y - FLOOR_SEARCH.up; py <= y + FLOOR_SEARCH.down; py += 2) {
      if (this.solidAt(x, py) && !this.solidAt(x, py - 2)) return Math.round(py / 2) * 2;
    }
    return null;
  }
}

export type SpecialEvent = { id: SwordId; x: number; y: number };
