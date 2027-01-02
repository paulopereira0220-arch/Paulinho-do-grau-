import type { Combatant } from '../../core/combat/CombatSystem';
import type { Rect } from '../../core/geometry';
import type { FiendMove, WidowConfig } from '../../data';
import type { EnemyParts } from '../Enemy';
import { Fiend } from '../fiend/Fiend';
import type { FiendStateName } from '../fiend/states/types';
import { entranceState, lurkingState } from '../shared/entranceStates';
import { BOSS_FILMS } from '../../world/bossFilms';
import { DevourState } from './states/DevourState';
import { RoarState } from './states/RoarState';
import moves from './images/moves.json';

type WidowMove = WidowConfig['moves'][number];
/** Onde o ácido do desenho fere, quadro por quadro: esquerda, topo, direita e base, a partir dos pés. */
const ACID: Record<string, number[][][]> = moves.hits;
/** Cada pixel do desenho vale isto na tela. Use múltiplos de 0,5. */
export const WIDOW_SCALE = 1.5;
/** As gotas não caem em linha perfeita. */
const SCATTER = [0, 9, -7, 4, -11, 6, -3, 10] as const;

/**
 * Chefe do Vale do Enxofre. Luta com a mesma lista de golpes dos monstros do Vale (data/enemies/widow.json),
 * e acrescenta o puxão de cabelo, o jato e os espinhos de ácido, a chuva de ácido e a fúria com metade da vida.
 */
export class Widow extends Fiend {
  readonly bossName = 'Viúva do Enxofre';
  readonly finisher = 'melt';
  isEnraged = false;
  /** Há quanto tempo segura o Paulinho. null = ainda não pegou. */
  holdTime: number | null = null;
  protected override readonly spoutLook = 'gold';
  private nextSpill = 0;

  constructor(
    readonly plan: WidowConfig,
    parts: EnemyParts,
  ) {
    super(plan, parts, [
      RoarState,
      DevourState,
      lurkingState<Widow, FiendStateName>(),
      entranceState<Widow, FiendStateName>(BOSS_FILMS.widow, 'stalk'),
    ]);
  }

  /** Gritando: na entrada, depois do filme, e ao ficar furiosa. */
  get isRoaring(): boolean {
    return this.state === 'roar' || (this.state === 'waking' && this.step > 0);
  }

  /** Grande demais para a mão do Paulinho. */
  override canBeGrabbed(): boolean {
    return false;
  }

  /** Matou o Paulinho: larga o que estiver fazendo e vai buscá-lo. */
  devour(): void {
    if (!this.health.isEmpty) this.machine.change('devour');
  }

  override chooseMove(): FiendStateName | null {
    const { below } = this.plan.rage;
    if (!this.isEnraged && this.isOnScreen && this.health.current <= this.health.max * below) return 'roar';
    return super.chooseMove();
  }

  override takeRest(): void {
    super.takeRest();
    if (this.isEnraged) this.rest *= this.plan.rage.restScale;
  }

  override fixedUpdate(dt: number): void {
    super.fixedUpdate(dt);
    this.spillTrail();
  }

  override release(): void {
    super.release();
    const { rain } = this.act;
    const { projectiles, player } = this.parts;
    if (rain)
      for (let i = 0; i < rain.count; i++) {
        // A primeira cai em cima dele; as outras se espalham para os dois lados.
        const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const x = player.x + side * rain.gap + SCATTER[i % SCATTER.length]!;
        projectiles.drip(this, x, this.y, i * rain.every, rain.damage);
      }
  }

  /** O jato e os espinhos ferem exatamente onde o desenho mostra o ácido. */
  override strike(place?: Rect): boolean {
    const frames = place ? undefined : ACID[this.move.name];
    if (!frames) return super.strike(place);
    const boxes = frames[Math.min(frames.length - 1, Math.floor(this.attackProgress * frames.length))]!;
    return boxes.some(([left, top, right, bottom]) => {
      const width = (right! - left!) * WIDOW_SCALE;
      const near = this.x + this.facing * left! * WIDOW_SCALE;
      return super.strike({
        x: this.facing === 1 ? near : near - width,
        y: this.y + top! * WIDOW_SCALE,
        width,
        height: (bottom! - top!) * WIDOW_SCALE,
      });
    });
  }

  /** Chefe não sente por inteiro o gelo e as raízes. */
  protected override get isMinor(): boolean {
    return false;
  }

  protected override afterHit(target: Combatant): void {
    const { pull } = this.act;
    if (pull > 0) target.yank?.(Math.sign(this.x - target.x) * pull);
  }

  protected override fits(move: FiendMove): boolean {
    const { fury } = this.find(move);
    return (!fury || this.isEnraged) && super.fits(move);
  }

  /** O golpe atual, com o que só ela tem. */
  private get act(): WidowMove {
    return this.find(this.move);
  }

  private find(move: FiendMove): WidowMove {
    return this.plan.moves.find(({ name }) => name === move.name)!;
  }

  /** Arrastando-se, deixa um rastro de ácido. */
  private spillTrail(): void {
    const { trail } = this.act;
    if (trail === 0 || this.state !== 'rush' || this.attackPhase !== 'active') {
      this.nextSpill = 0;
      return;
    }
    this.nextSpill -= Math.abs(this.x - this.previous.x);
    if (this.nextSpill > 0) return;
    this.nextSpill = trail;
    const back: 1 | -1 = this.facing === 1 ? -1 : 1;
    this.parts.projectiles.spill(this, this.x + back * 40, this.y, 0.1, back);
  }
}
