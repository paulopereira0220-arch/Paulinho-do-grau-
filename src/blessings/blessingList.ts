import { blessingsConfig, type BlessingConfig, type BlessingId } from '../data';

export const blessingById = (id: BlessingId): BlessingConfig => blessingsConfig.find((item) => item.id === id)!;

/** Sorteia `count` bênçãos diferentes entre as que o Paulinho ainda não tem. */
export function drawBlessings(owned: readonly string[], random: () => number, count = 3): BlessingConfig[] {
  const left = blessingsConfig.filter(({ id }) => !owned.includes(id));
  const drawn: BlessingConfig[] = [];
  while (drawn.length < count && left.length > 0) drawn.push(...left.splice(Math.floor(random() * left.length), 1));
  return drawn;
}
