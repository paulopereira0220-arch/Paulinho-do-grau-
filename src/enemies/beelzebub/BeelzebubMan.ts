import type { Hit, HitOutcome } from '../../core/combat/CombatSystem';
import type { BeelzebubConfig, FiendMove } from '../../data';
import type { EnemyParts } from '../Enemy';
import { Beelzebub } from './Beelzebub';
import { ChangeState } from './states/ChangeState';
import { MeetState } from './states/MeetState';
import { VanishState } from './states/VanishState';

/** Primeira forma: socos, chute, moscas e ritual. Não morre aqui: no fim da vida ele se transforma na mosca. */
export class BeelzebubMan extends Beelzebub {
  readonly bossName = 'Belzebu';
  /** Quem toma o lugar dele quando some. */
  readonly heir = 'beelzebubFly';
  readonly change: NonNullable<BeelzebubConfig['change']>;

  constructor(plan: BeelzebubConfig, parts: EnemyParts) {
    super(plan, parts, [MeetState, VanishState, ChangeState]);
    this.change = plan.change!;
    this.health.floor = plan.maxHealth * this.change.below;
  }

  get isChanging(): boolean {
    return this.state === 'change';
  }

  /** De 0 a 1 enquanto o corpo muda. Antes disso ele só sangra e fala. */
  get changed(): number {
    if (!this.isChanging) return 0;
    return Math.min(1, Math.max(0, (this.timeInState() - this.change.startAt) / this.change.time));
  }

  override takeHit(hit: Hit): HitOutcome {
    return this.isChanging ? 'ignored' : super.takeHit(hit);
  }

  override fixedUpdate(dt: number): void {
    super.fixedUpdate(dt);
    const ready = this.health.current <= this.health.floor && !this.isGone;
    if (ready && !this.isChanging && this.state !== 'devour') this.machine.change('change');
  }

  /** Pisa para a frente só o que falta: assim os três golpes batem no Paulinho, sem passar por cima dele. */
  override get lunge(): number {
    return Math.min(super.lunge, Math.max(0, this.playerDistance - 46) * 7);
  }

  /** O golpe que emenda no sumiço: aparece nas costas do Paulinho já batendo. */
  ambush(): void {
    this.move = this.plan.moves.find(({ name }) => name === 'combo')!;
  }

  protected override fits(move: FiendMove): boolean {
    // Sumir não precisa de caminho livre pelo chão.
    if (move.kind === 'vanish') return this.playerDistance >= move.near && this.playerDistance <= move.far;
    return super.fits(move);
  }
}
