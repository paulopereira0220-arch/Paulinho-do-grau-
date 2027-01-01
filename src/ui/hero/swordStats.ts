import { combatConfig, type SwordConfig } from '../../data';

/** Um número só para comparar espadas: dano por segundo dos três golpes, com um tanto pelo peso e pelo alcance. */
export function strengthOf({ damage, posture, reach, pace }: SwordConfig): number {
  const { combo } = combatConfig.sword;
  const time = combo.reduce((sum, hit) => sum + (hit.windup + hit.recovery) * pace + hit.active, 0);
  const total = combo.reduce((sum, hit) => sum + hit.damage * damage, 0);
  return Math.round(((total / time) * posture ** 0.35 + reach) * 10);
}

/** Dano de cada golpe da sequência, como aparece na luta. */
export const comboDamage = ({ damage }: SwordConfig): number[] =>
  combatConfig.sword.combo.map((hit) => Math.round(hit.damage * damage));

const percent = (value: number) => `${value > 0 ? '+' : ''}${Math.round(value * 100)}%`;
/** Quanto é mais rápida do que a espada inicial. */
export const paceText = ({ pace }: SwordConfig): string => (pace === 1 ? 'Normal' : percent(1 / pace - 1));
export const reachText = ({ reach }: SwordConfig): string => (reach === 0 ? 'Normal' : `+${reach}`);
