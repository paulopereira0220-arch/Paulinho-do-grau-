import type { WorldConfig } from '../data';

/** Marca guardada no save quando o chefe final de um mundo morre. */
export const worldFlag = (worldId: string): string => `mundo-vencido:${worldId}`;

/** O primeiro mundo está sempre aberto; cada um dos outros abre com a morte do chefe do anterior. */
export function isWorldOpen({ opensAfter }: WorldConfig, flags: readonly string[]): boolean {
  return opensAfter === null || flags.includes(worldFlag(opensAfter));
}
