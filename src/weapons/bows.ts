import { bowsConfig, type BowConfig } from '../data';

/** O arco com este nome. Sem nome, ou com um que saiu do jogo, nenhum. */
export const bowById = (id: string | null): BowConfig | null => bowsConfig.find((bow) => bow.id === id) ?? null;
