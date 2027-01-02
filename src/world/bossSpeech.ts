import { bossTalksConfig, type BossScene, type DialogueLine } from '../data';
import type { GameState } from '../services/GameState';

/** Marca de que a conversa inteira já foi ouvida. */
const heardFlag = (boss: string, scene: BossScene): string => `ouviu:${boss}:${scene}`;

/** O que o chefe diz agora: na primeira vez, a conversa inteira; nas voltas, uma frase só. Sala de teste (`keep` falso) não guarda nada. */
export function bossLines(state: GameState, boss: string, scene: BossScene, keep: boolean): DialogueLine[] {
  const talks = bossTalksConfig.filter((talk) => talk.boss === boss && talk.scene === scene);
  const again = talks.filter(({ first }) => !first);
  const isNew = !state.hasFlag(heardFlag(boss, scene));
  if (isNew || again.length === 0) {
    if (keep) state.setFlag(heardFlag(boss, scene));
    return talks.find(({ first }) => first)?.lines ?? [];
  }
  return again[state.progress.deaths % again.length]!.lines;
}
