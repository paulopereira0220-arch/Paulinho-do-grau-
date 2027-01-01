import type { AttackTimeline } from '../../../core/combat/AttackTimeline';
import type { State } from '../../../core/state-machine/StateMachine';
import type { TrainingDummyConfig } from '../../../data';

export type DummyStateName = 'idle' | 'attack' | 'stunned' | 'broken' | 'fallen';

export interface DummyContext {
  readonly config: TrainingDummyConfig;
  /** false = boneco parado; true = boneco que bate, para treinar o aparo. */
  readonly attacks: boolean;
  timeline: AttackTimeline | null;
  /** Há quanto tempo o jogador está ao alcance. */
  nearTime: number;
  timeInState(): number;
  playerDistance(): number;
  facePlayer(): void;
  startSwing(): void;
  strike(): void;
  recoverPosture(): void;
  rebuild(): void;
}

export type DummyState = State<DummyContext, DummyStateName>;
