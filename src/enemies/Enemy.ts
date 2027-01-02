import type { AttackPhase } from '../core/combat/AttackTimeline';
import type { Afflictions } from '../core/combat/Afflictions';
import type { Combatant, CombatSystem } from '../core/combat/CombatSystem';
import type { Health } from '../core/components/Health';
import type { Posture } from '../core/components/Posture';
import type { PhysicsBody } from '../player/PlayerMotor';
import type { EnemyKind } from '../world/roomData';
import type { EventBus } from '../services/EventBus';
import type { Projectiles } from './projectiles/Projectiles';
import type { Pack } from './shared/Pack';

/** O que a sala e o desenho precisam saber de qualquer inimigo. */
export interface Enemy extends Combatant {
  readonly state: string;
  readonly facing: 1 | -1;
  readonly health: Health;
  readonly posture: Posture;
  readonly attackPhase: AttackPhase | null;
  /** Conta os golpes recebidos, para o desenho saber quando piscar. */
  readonly hitCount: number;
  readonly lastHitDirection: 1 | -1;
  /** Posição no passo anterior, para o movimento ser liso em qualquer tela. */
  readonly previous: { x: number; y: number };
  /** Já se desfez: a sala pode tirá-lo. */
  readonly isGone: boolean;
  /** Nome na barra grande de vida. Só os chefes têm. */
  readonly bossName?: string;
  /** Chefe que tem uma cena própria ao matar o jogador. */
  devour?(): void;
  /** Qual é a cena: despedaçar (o comum), derreter ou ser comido pelas moscas. */
  readonly finisher?: 'melt' | 'swarm';
  /** Ainda não acordou: a barra do chefe espera. */
  readonly isAsleep?: boolean;
  /** Ao sumir, dá lugar a este: é a segunda forma de um chefe. */
  readonly heir?: EnemyKind;
  readonly holdTime?: number | null;
  /** Segundos desde que o Paulinho o agarrou; null = está solto. */
  readonly grabTime?: number | null;
  /** Fogo, veneno e frio das espadas. */
  readonly afflictions?: Afflictions;
  fixedUpdate(dt: number): void;
}

/** Só o desenho de um inimigo. `alpha` vai de 0 (passo anterior) a 1 (passo atual). */
export interface EnemyView {
  render(dt: number, alpha: number): void;
  destroy(): void;
}

/** O que todo inimigo recebe ao nascer. */
export interface EnemyParts {
  /** Tipo dele, como está no arquivo da sala. */
  kind?: string;
  system: CombatSystem;
  bus: EventBus;
  player: Combatant;
  projectiles: Projectiles;
  pack: Pack;
  x: number;
  y: number;
  createBody(x: number, y: number, width: number, height: number): PhysicsBody;
  /** Há parede ou chão neste ponto, em pixels? */
  solidAt(x: number, y: number): boolean;
  /** Este ponto aparece na tela? */
  sees(x: number, y: number): boolean;
  /** Sorteio de 0 a 1. Nos testes, é fixo. */
  random(): number;
}
