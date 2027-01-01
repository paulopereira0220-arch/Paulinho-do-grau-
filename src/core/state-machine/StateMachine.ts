/** Um estado do jogador, de um inimigo ou de um chefe. Cada um fica em seu próprio arquivo. */
export interface State<Context, Name extends string> {
  readonly name: Name;
  enter?(context: Context): void;
  /** Devolve o nome do próximo estado, ou null para continuar neste. */
  update(context: Context, dt: number): Name | null;
  exit?(context: Context): void;
}

export class StateMachine<Context, Name extends string> {
  private readonly states: Map<Name, State<Context, Name>>;
  private active: State<Context, Name>;
  private time = 0;

  constructor(
    private readonly context: Context,
    states: readonly State<Context, Name>[],
    initial: Name,
  ) {
    this.states = new Map(states.map((state) => [state.name, state]));
    this.active = this.find(initial);
    this.active.enter?.(context);
  }

  get current(): Name {
    return this.active.name;
  }

  /** Segundos no estado atual. */
  get elapsed(): number {
    return this.time;
  }

  update(dt: number): void {
    this.time += dt;
    const before = this.active;
    const next = before.update(this.context, dt);
    // Se algo de fora trocou o estado no meio do passo (um aparo, por exemplo), essa troca é que vale.
    if (next !== null && this.active === before) this.change(next);
  }

  /** Troca forçada, para coisas que vêm de fora (levar dano, morrer). */
  change(name: Name): void {
    const next = this.find(name);
    this.active.exit?.(this.context);
    this.active = next;
    this.time = 0;
    next.enter?.(this.context);
  }

  private find(name: Name): State<Context, Name> {
    const state = this.states.get(name);
    if (!state) throw new Error(`Estado desconhecido: ${name}`);
    return state;
  }
}
