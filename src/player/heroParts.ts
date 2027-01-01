import { bodyPart, type BodyPart } from '../effects/bodyPart';
import { drawHeroPart } from './heroArtist';
import { LIMP_POSE } from './heroPoses';

/** Da parte de trás para a da frente. */
export const HERO_PARTS = ['torso', 'farLeg', 'farArm', 'nearLeg', 'nearArm', 'head'] as const;
export type HeroPart = (typeof HERO_PARTS)[number];

let parts: BodyPart[] | null = null;
/** O Paulinho mole, separado em pedaços, para a cena em que o demônio o despedaça. */
export const heroParts = (): BodyPart[] =>
  (parts ??= HERO_PARTS.map((name) => bodyPart(name, drawHeroPart(name, LIMP_POSE))));
