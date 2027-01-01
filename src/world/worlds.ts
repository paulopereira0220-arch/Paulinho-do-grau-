import type { WorldConfig } from '../data';

/** Marca guardada no save quando o Paulinho entra no portal do chefe de um mundo. */
export const worldFlag = (worldId: string): string => `mundo-vencido:${worldId}`;

/** O primeiro mundo está sempre aberto; cada um dos outros abre quando se passa pelo portal do chefe do anterior. */
export function isWorldOpen({ opensAfter }: WorldConfig, flags: readonly string[]): boolean {
  return opensAfter === null || flags.includes(worldFlag(opensAfter));
}
