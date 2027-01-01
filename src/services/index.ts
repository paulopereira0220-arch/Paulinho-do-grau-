import type { InputManager } from '../input/InputManager';
import type { Blessings } from '../blessings/Blessings';
import type { Armory } from '../weapons/Armory';
import type { AudioManager } from './AudioManager';
import type { ErrorLog } from './ErrorLog';
import type { EventBus } from './EventBus';
import type { GameState } from './GameState';
import type { PauseController } from './PauseController';
import type { RoomRouter } from './RoomRouter';
import type { SaveManager } from './SaveManager';
import type { Vitals } from './Vitals';

/** Tudo o que as cenas e a interface recebem. Montado uma única vez em App.ts. */
export interface Services {
  readonly bus: EventBus;
  readonly input: InputManager;
  readonly state: GameState;
  readonly save: SaveManager;
  readonly armory: Armory;
  readonly blessings: Blessings;
  readonly vitals: Vitals;
  readonly router: RoomRouter;
  readonly pause: PauseController;
  readonly audio: AudioManager;
  readonly errors: ErrorLog;
}
