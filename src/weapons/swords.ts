import { swordsConfig, type SwordConfig } from '../data';

/** Espada pelo nome guardado no save. Um nome que não existe mais vira a espada inicial. */
export function swordById(id: string): SwordConfig {
  return swordsConfig.find((sword) => sword.id === id) ?? swordsConfig[0]!;
}
