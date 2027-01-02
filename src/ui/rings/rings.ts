import { ringsConfig, type RingConfig, type RingId } from '../../data';
import beelzebub from './images/beelzebub.webp';
import horned from './images/horned.webp';
import widow from './images/widow.webp';

/** Anéis recortados da imagem do dono (references/aneis.jpg). Não repintar. */
export const RING_IMAGES: Record<RingId, string> = { horned, widow, beelzebub };
export const ringById = (id: RingId): RingConfig => ringsConfig.find((ring) => ring.id === id)!;
