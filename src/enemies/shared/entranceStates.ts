import type { State } from '../../core/state-machine/StateMachine';
import type { EventBus, FilmId } from '../../services/EventBus';
import type { SharedStateName } from './types';

export type EntranceStateName = 'dormant' | 'waking';

/** A câmera chega no chefe antes de o filme entrar. */
export const FILM_AT = 0.45;

/** O que a entrada usa de um chefe. */
interface Host {
  readonly config: { readonly dormant: { distance: number; time: number } | null };
  readonly parts: { readonly bus: EventBus };
  readonly motor: { walk(speed: number, dt: number): void };
  readonly x: number;
  readonly y: number;
  readonly playerDistance: number;
  readonly isOnScreen: boolean;
  step: number;
  facePlayer(): void;
  timeInState(): number;
  takeRest(): void;
}

/** Espera parado até o Paulinho chegar perto. */
export const lurkingState = <E extends Host, N extends string>(): State<
  E,
  N | EntranceStateName | SharedStateName
> => ({
  name: 'dormant',
  update(boss, dt) {
    boss.facePlayer();
    boss.motor.walk(0, dt);
    return boss.isOnScreen && boss.playerDistance < (boss.config.dormant?.distance ?? 0) ? 'waking' : null;
  },
});

/** A câmera vai até ele, passa o filme do dono, ele ruge, e a luta começa. */
export const entranceState = <E extends Host, N extends string>(
  film: FilmId,
  fight: N,
): State<E, N | EntranceStateName | SharedStateName> => ({
  name: 'waking',
  enter(boss) {
    boss.facePlayer();
    boss.step = 0;
    boss.parts.bus.emit('boss:focus', { seconds: boss.config.dormant?.time ?? 0 });
  },
  update(boss, dt) {
    boss.motor.walk(0, dt);
    const now = boss.timeInState();
    // O filme para o jogo: o rugido só vem quando ele acaba.
    if (boss.step === 0 && now >= FILM_AT) {
      boss.step = 1;
      boss.parts.bus.emit('film:play', { film });
    } else if (boss.step === 1) {
      boss.step = 2;
      boss.parts.bus.emit('enemy:roar', { x: boss.x, y: boss.y });
    }
    return now >= (boss.config.dormant?.time ?? 0) ? fight : null;
  },
  exit(boss) {
    boss.step = 0;
    boss.takeRest();
  },
});
