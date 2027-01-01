import type { Combatant, CombatSystem } from '../core/combat/CombatSystem';
import type { SwordConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import type { Vitals } from '../services/Vitals';

/** Até onde chega a explosão de um inimigo morto. */
const BLAST_RADIUS = 64;
/** O frio da espada de fogo e gelo: metade da velocidade. */
const DUALITY_CHILL = 0.5;
/** Chefes sentem menos o frio. */
const NO_HIT = { windup: 0, active: 0.1, recovery: 0, range: 1, top: 0, height: 1, lunge: 0, hitStop: 0.04 } as const;

/**
 * Poder de cada espada. `amount` e `time` em swords.json:
 * burn, poison e duality = dano por segundo e duração; chill = velocidade que sobra e duração;
 * regen = vida e de quantos em quantos segundos; bloom = vida e de quantos em quantos acertos;
 * crit = chance; feast = vida por morte; armor = parte do dano que some; hex = parte a mais de fervor;
 * blast = dano da explosão; leech = parte do dano que vira vida; ram = força do empurrão.
 */
export class SwordPowers {
  private regenTime = 0;
  private hits = 0;
  private cold = false;
  /** Vida roubada que ainda não completou um ponto. */
  private stolen = 0;
  private readonly blasts: { x: number; y: number }[] = [];
  private readonly stop: () => void;

  constructor(
    private readonly sword: () => SwordConfig,
    private readonly owner: Combatant,
    private readonly system: CombatSystem,
    private readonly vitals: Vitals,
    private readonly bus: EventBus,
    private readonly random: () => number,
  ) {
    this.stop = bus.on('enemy:died', ({ x, y, coins }) => coins > 0 && this.onKill(x, y));
  }

  destroy(): void {
    this.stop();
  }

  get damageTaken(): number {
    const { kind, amount } = this.sword().power;
    return kind === 'armor' ? 1 - amount : 1;
  }

  get fervorScale(): number {
    const { kind, amount } = this.sword().power;
    return kind === 'hex' ? 1 + amount : 1;
  }

  /** Sorteia se este golpe vai causar o dobro. */
  rollCritical(): boolean {
    const { kind, amount } = this.sword().power;
    return kind === 'crit' && this.random() < amount;
  }

  /** A lâmina, ou um pedaço do golpe especial, machucou alguém. */
  touch(target: Combatant, damage: number): void {
    const { kind, amount, time } = this.sword().power;
    if (kind === 'burn' || kind === 'poison' || kind === 'chill') target.afflict?.({ kind, amount, seconds: time });
    else if (kind === 'duality') {
      this.cold = !this.cold;
      target.afflict?.(
        this.cold ? { kind: 'chill', amount: DUALITY_CHILL, seconds: time } : { kind: 'burn', amount, seconds: time },
      );
    } else if (kind === 'ram') target.shove?.(amount);
    else if (kind === 'leech') this.steal(damage * amount);
    else if (kind === 'bloom' && ++this.hits >= time) {
      this.hits = 0;
      this.mend(amount);
    }
  }

  fixedUpdate(dt: number): void {
    const { kind, amount, time } = this.sword().power;
    this.regenTime += dt;
    if (kind === 'regen' && this.regenTime >= time) {
      this.regenTime = 0;
      this.vitals.heal(amount);
    }
    // Um por passo: assim uma explosão pode puxar outra sem virar um laço sem fim.
    const blast = this.blasts.shift();
    if (blast) this.explode(blast, amount);
  }

  private onKill(x: number, y: number): void {
    const { kind, amount } = this.sword().power;
    if (kind === 'feast') this.mend(amount);
    if (kind === 'blast') this.blasts.push({ x, y });
  }

  private explode({ x, y }: { x: number; y: number }, damage: number): void {
    this.bus.emit('sword:blast', { x, y });
    const attack = { ...NO_HIT, damage, posture: damage };
    const area = { x: x - BLAST_RADIUS, y: y - BLAST_RADIUS, width: BLAST_RADIUS * 2, height: BLAST_RADIUS * 2 };
    for (const direction of [-1, 1] as const) {
      // Cada metade empurra para o seu lado.
      const half = { ...area, x: direction === -1 ? area.x : x, width: BLAST_RADIUS };
      const swing = { attacker: this.owner, attack, critical: false, direction, struck: this.struck };
      this.system.strike({ ...swing, strength: 'dimensional' }, half);
    }
    this.struck.clear();
  }
  private readonly struck = new Set<Combatant>();

  private steal(amount: number): void {
    this.stolen += amount;
    const whole = Math.floor(this.stolen);
    if (whole < 1) return;
    this.stolen -= whole;
    this.vitals.heal(whole);
  }

  private mend(amount: number): void {
    this.vitals.heal(amount);
    this.bus.emit('sword:mended', { x: this.owner.x, y: this.owner.y });
  }
}
