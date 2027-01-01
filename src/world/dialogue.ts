import { dialoguesConfig, type DialogueConfig, type DialogueLine } from '../data';
import type { GameState } from '../services/GameState';

/** Conversa de todo dia, quando não há novidade. */
const IDLE = 'idle';

/** A conversa que vem agora. A lista já está na ordem de importância; no mesmo grupo, elas se revezam. */
export function nextDialogue({ progress }: GameState): DialogueConfig {
  const { flags, heard, deaths, toldDeaths, killer, talks } = progress;
  const fits = dialoguesConfig.filter(
    (talk) =>
      !(talk.once && heard.includes(talk.id)) &&
      (talk.flag === null || flags.includes(talk.flag)) &&
      (talk.unless === null || !flags.includes(talk.unless)) &&
      deaths >= talk.deaths &&
      (talk.killer === null || (talk.killer === killer && deaths > toldDeaths)),
  );
  const first = fits[0]!;
  if (first.once) return first;
  const group = fits.filter((talk) => talk.group === first.group);
  return group[(first.group === IDLE ? talks : deaths) % group.length]!;
}

/** Ela tem uma novidade para contar? */
export const hasNews = (state: GameState): boolean => nextDialogue(state).group !== IDLE;

export function talk(state: GameState): DialogueLine[] {
  const next = nextDialogue(state);
  state.hear(next);
  return next.lines;
}
