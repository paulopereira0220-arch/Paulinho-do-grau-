/** Estados que todo inimigo que luta tem. */
export type SharedStateName = 'hurt' | 'stunned' | 'broken' | 'grabbed' | 'dying';

/** O que os estados comuns usam de um inimigo. */
export interface SharedBody {
  readonly config: { hurtTime: number; brokenTime: number; dyingTime: number };
  readonly isAirborne: boolean;
  timeInState(): number;
  brake(dt: number): void;
  walkToHold(dt: number): void;
  countStun(dt: number): boolean;
  recoverPosture(): void;
  vanish(): void;
}
