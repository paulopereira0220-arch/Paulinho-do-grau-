import { PixelCanvas } from '../../art/PixelCanvas';
import { bodyPart, type BodyPart } from '../../effects/bodyPart';
import { ENEMY_ART, enemySource, type EnemyArt, type EnemyArtId } from './enemyArt';
import { inLeg, type Box, type SpriteRig } from './rig';

export const VICTIM_PARTS = ['held', 'legBack', 'legFront', 'torso', 'head'] as const;
export type VictimPart = (typeof VICTIM_PARTS)[number];

const inBox = (box: Box | undefined, x: number, y: number): boolean =>
  box !== undefined && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];

function partAt(rig: SpriteRig, x: number, y: number): VictimPart {
  if (inBox(rig.held, x, y)) return 'held';
  if (inBox(rig.head, x, y)) return 'head';
  if (inLeg(rig.legs[0], x, y)) return 'legBack';
  return inLeg(rig.legs[1], x, y) ? 'legFront' : 'torso';
}

/** Corta o desenho do dono em pedaços para o agarrão. Nenhum pixel muda, some ou se repete. */
export function cutVictim(source: PixelCanvas, rig: SpriteRig): { name: VictimPart; canvas: PixelCanvas }[] {
  const pieces = VICTIM_PARTS.map((name) => ({ name, canvas: new PixelCanvas(source.width, source.height) }));
  source.data.forEach((value, i) => {
    const part = partAt(rig, i % source.width, Math.floor(i / source.width));
    pieces.find(({ name }) => name === part)!.canvas.data[i] = value;
  });
  return pieces.filter(({ canvas }) => canvas.data.some(Boolean));
}

/** Os que têm cabeça marcada no `rig` podem ser agarrados. */
export const VICTIMS = (Object.keys(ENEMY_ART) as EnemyArtId[]).filter((id) => (ENEMY_ART[id] as EnemyArt).rig.head);

const parts = new Map<EnemyArtId, BodyPart[]>();
export function victimParts(id: EnemyArtId): BodyPart[] {
  let found = parts.get(id);
  if (!found) {
    found = cutVictim(enemySource(id), ENEMY_ART[id].rig).map(({ name, canvas }) => bodyPart(name, canvas));
    parts.set(id, found);
  }
  return found;
}
