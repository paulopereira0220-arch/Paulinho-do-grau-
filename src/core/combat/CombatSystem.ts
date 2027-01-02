import type { AttackConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import type { Affliction } from './Afflictions';
import type { GrabShape } from './grabScript';
import { contactPoint, overlaps, type Rect } from '../geometry';

export type Team = 'player' | 'enemy';
export type HitStrength = 'light' | 'heavy' | 'dimensional' | 'execution';

export interface Hit {
  amount: number;
  posture: number;
  critical: boolean;
  strength: HitStrength;
  /** Lado para onde o golpe empurra. */
  direction: 1 | -1;
  /** Dano extra, que não gasta a abertura do contra-ataque. */
  plain?: boolean;
  /** Tipo de quem bateu. */
  from?: string | null;
}

/**
 * damaged = machucou; parried = foi aparado; blocked = parou no escudo;
 * destroyed = era um projétil e se desfez; ignored = não teve efeito (invencível).
 */
export type HitOutcome = 'damaged' | 'parried' | 'blocked' | 'destroyed' | 'ignored';

/** Quem pode bater e apanhar. */
export interface Combatant {
  /** Tem sangue para perder? */
  readonly bleeds: boolean;
  readonly team: Team;
  readonly x: number;
  readonly y: number;
  readonly hurtbox: Rect;
  /** Aberto a um contra-ataque crítico, depois de ter um golpe aparado. */
  readonly isCounterOpen: boolean;
  /** Postura quebrada: pode ser executado. */
  readonly isExecutable: boolean;
  /** Tipo de inimigo, para a sineira saber quem matou o Paulinho. */
  readonly breed?: string | undefined;
  /** É um tiro, uma poça ou uma onda, e não uma criatura: o arco não mira nele. */
  readonly isShot?: boolean;
  /** Multiplica o dano que ele causa. */
  readonly damageScale?: number;
  /** Já morreu e só está caindo. */
  readonly isDefeated?: boolean;
  takeHit(hit: Hit): HitOutcome;
  onParried(): void;
  /** Poderes das espadas: só quem sente precisa ter. Queimar, prender no lugar e empurrar mais longe. */
  afflict?(affliction: Affliction): void;
  root?(seconds: number): void;
  shove?(force: number): void;
  /** Puxão do cabelo da chefe do Vale. */
  yank?(speed: number): void;
}

/** Inimigo que o Paulinho consegue agarrar. Chefes, bonecos e projéteis não têm isto. */
export interface Captive extends Combatant {
  readonly grabShape: GrabShape;
  /** Está vivo e sobre um chão na altura `floor`? */
  canBeGrabbed(floor: number): boolean;
  /** Fica preso e vai até `x`, se houver espaço. */
  hold(x: number, floor: number): void;
  /** Cabe alguém em pé neste ponto do mesmo chão? */
  canStand(x: number): boolean;
  /** Último golpe da cena: sempre mata. */
  finish(direction: 1 | -1): void;
}

/** Largura de corpo para a qual o alcance da mão foi pensado. Nos mais largos ela conta até a borda, e não até o meio. */
const SLIM_BODY = 24;

const isCaptive = (fighter: Combatant): fighter is Captive => 'canBeGrabbed' in fighter;

/** Crítico multiplica uma vez só, mesmo que existam dois motivos para ele. */
export function damageAmount(base: number, critical: boolean, multiplier: number): number {
  return Math.round(base * (critical ? multiplier : 1));
}

/** Um golpe em andamento. Guarda quem já foi atingido, para não acertar duas vezes. */
export interface Swing {
  attacker: Combatant;
  attack: AttackConfig;
  strength: HitStrength;
  critical: boolean;
  /** Nunca é crítico. */
  plain?: boolean;
  direction: 1 | -1;
  struck: Set<Combatant>;
  /** Chamado para cada um que o golpe machucou. */
  onDamaged?(target: Combatant, amount: number): void;
}

/** Junta todos que lutam na sala e decide o resultado de cada golpe. */
export class CombatSystem {
  private readonly fighters = new Set<Combatant>();

  constructor(
    private readonly bus: EventBus,
    private readonly criticalMultiplier: number,
  ) {}

  add(fighter: Combatant): void {
    this.fighters.add(fighter);
  }

  remove(fighter: Combatant): void {
    this.fighters.delete(fighter);
  }

  /** Todos os que lutam contra este time e ainda estão de pé. */
  rivalsOf(team: Team): Combatant[] {
    return [...this.fighters].filter((fighter) => fighter.team !== team && !fighter.isDefeated);
  }

  /** Aplica o golpe em quem estiver na área. Devolve quantos foram machucados agora. */
  strike(swing: Swing, area: Rect): number {
    const { attacker, attack, strength, direction, struck } = swing;
    let damaged = 0;
    for (const target of this.fighters) {
      if (target.team === attacker.team || struck.has(target) || !overlaps(area, target.hurtbox)) continue;
      const plain = swing.plain === true;
      const critical = !plain && (swing.critical || target.isCounterOpen);
      const base = attack.damage * (attacker.damageScale ?? 1);
      const amount = damageAmount(base, critical, this.criticalMultiplier);
      const point = contactPoint(area, target.hurtbox);
      const from = attacker.breed ?? null;
      const outcome = target.takeHit({ amount, posture: attack.posture, critical, strength, direction, plain, from });
      if (outcome === 'ignored') continue;
      struck.add(target);
      if (outcome === 'parried') {
        attacker.onParried();
        this.bus.emit('combat:parried', point);
        continue;
      }
      if (outcome === 'blocked') this.bus.emit('combat:blocked', point);
      if (outcome !== 'damaged') continue;
      damaged++;
      this.bus.emit('combat:hit', {
        ...point,
        amount,
        critical,
        strength,
        direction,
        target: target.team,
        bleeds: target.bleeds,
        hitStop: attack.hitStop,
      });
      swing.onDamaged?.(target, amount);
    }
    return damaged;
  }

  /** Quem está ao alcance da mão: primeiro na frente, depois colado atrás. */
  findCaptive(from: Combatant, facing: 1 | -1, reach: number, behindReach: number): Captive | null {
    let best: Captive | null = null;
    let bestDistance = Infinity;
    for (const target of this.fighters) {
      if (target.team === from.team || !isCaptive(target) || !target.canBeGrabbed(from.y)) continue;
      const ahead = (target.x - from.x) * facing;
      const girth = Math.max(0, (target.hurtbox.width - SLIM_BODY) / 2);
      if (ahead > reach + girth || ahead < -behindReach - girth) continue;
      const distance = ahead >= 0 ? ahead : reach - ahead;
      if (distance < bestDistance) [best, bestDistance] = [target, distance];
    }
    return best;
  }

  /** O alvo executável mais próximo, ou null. */
  findExecutable(from: Combatant, reach: number): Combatant | null {
    let best: Combatant | null = null;
    let bestDistance = reach;
    for (const target of this.fighters) {
      if (target.team === from.team || !target.isExecutable || Math.abs(target.y - from.y) > 24) continue;
      const distance = Math.abs(target.x - from.x);
      if (distance <= bestDistance) {
        best = target;
        bestDistance = distance;
      }
    }
    return best;
  }
}

/** Área de um golpe que sai da frente do corpo. */
export function attackArea(attack: AttackConfig, x: number, y: number, bodyWidth: number, facing: 1 | -1): Rect {
  const width = attack.range + bodyWidth / 2;
  return { x: facing === 1 ? x : x - width, y: y + attack.top, width, height: attack.height };
}
