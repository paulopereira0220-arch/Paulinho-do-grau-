import type { BeelzebubConfig, FiendMove } from '../../data';
import type { EnemyParts } from '../Enemy';
import { Fiend } from '../fiend/Fiend';
import type { FiendState, FiendStateName } from '../fiend/states/types';
import { FeastState } from './states/FeastState';
import { FuryState } from './states/FuryState';

type Move = BeelzebubConfig['moves'][number];
/** Quantas vezes a mais cada golpe se repete com a fúria acesa. */
const FURY_BEATS = 1.5;
/** A cada tiro a mira balança para um lado diferente. */
const SWAY = [0, 1, -1, 0.5, -0.5, 0.8, -0.8, 0.2] as const;

/** O que as duas formas do Belzebu têm em comum: golpes que se repetem, fúria e o fim nas mãos das moscas. */
export abstract class Beelzebub extends Fiend {
  abstract readonly bossName: string;
  readonly finisher = 'swarm';
  isEnraged = false;
  /** Há quanto tempo as moscas cobrem o Paulinho. null = ainda não chegou nele. */
  holdTime: number | null = null;
  protected override readonly spoutLook = 'blood';
  /** Quantas vezes o golpe atual já soltou o que tem. */
  private beat = 0;

  constructor(
    readonly plan: BeelzebubConfig,
    parts: EnemyParts,
    extra: readonly FiendState[],
  ) {
    super(plan, parts, [FuryState, FeastState, ...extra]);
  }

  /** Grande demais para a mão do Paulinho. */
  override canBeGrabbed(): boolean {
    return false;
  }

  /** Matou o Paulinho: larga o que estiver fazendo e vai até ele. */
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
    if (this.attackPhase !== 'active') {
      this.beat = 0;
      return;
    }
    if (this.state !== 'cast') return;
    // O estouro em volta é só no começo: depois dá para chegar perto e bater.
    if (this.act.around && this.attackProgress * this.beats < 1) this.strikeAround();
    // A primeira vez sai junto com o golpe; as outras, em intervalos iguais.
    while (this.beat < this.beats && this.attackProgress * this.beats >= this.beat) this.release();
  }

  override release(): void {
    const { act, beat } = this;
    const { projectiles, player } = this.parts;
    this.beat++;
    const { quake, shots, pyre, rain } = act;
    if (quake) projectiles.quake(this, this.x + this.facing * quake.from, this.floorBelow());
    if (shots) {
      const turn = SWAY[beat % SWAY.length]! * act.sway;
      const from = { x: this.x + this.facing * shots.x, y: this.y + shots.y };
      const target = { x: player.x, y: player.y - 20 };
      for (let i = 0; i < shots.count; i++) {
        const fan = (i - (shots.count - 1) / 2) * shots.spread;
        projectiles.shoot(this, from.x, from.y, target, fan + turn, shots.look, player);
      }
    }
    const floor = this.floorUnder(player.x, player.y - 4);
    if (pyre) {
      const side = beat % 2 ? 1 : -1;
      projectiles.erupt(this, player.x + side * pyre.lead * (beat % 3), floor, 0, { damage: pyre.damage });
    }
    if (rain)
      for (let i = 0; i < rain.count; i++) {
        const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
        const x = player.x + side * rain.gap + SWAY[(beat + i) % SWAY.length]! * rain.gap * 0.4;
        projectiles.drip(this, x, floor, i * rain.every, rain.damage, 'blood');
      }
  }

  /** O golpe atual, com o que só ele tem. */
  get act(): Move {
    return this.find(this.move);
  }

  /** Chefe não sente por inteiro o gelo e as raízes. */
  protected override get isMinor(): boolean {
    return false;
  }

  protected override fits(move: FiendMove): boolean {
    return (!this.find(move).fury || this.isEnraged) && super.fits(move);
  }

  protected find(move: FiendMove): Move {
    return this.plan.moves.find(({ name }) => name === move.name)!;
  }

  private get beats(): number {
    const { beats } = this.act;
    return this.isEnraged && beats > 1 ? Math.round(beats * FURY_BEATS) : beats;
  }
}
