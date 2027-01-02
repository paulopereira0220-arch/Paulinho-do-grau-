import type { Combatant, CombatSystem } from '../core/combat/CombatSystem';
import type { ArtifactId } from '../data';
import type { EventBus } from '../services/EventBus';
import type { Vitals } from '../services/Vitals';
import { artifactById } from './artifacts';

/** Até onde chegam os espinhos da coroa. */
const THORN_REACH = 74;
const BLOW = { posture: 12, windup: 0, active: 0.1, recovery: 0, range: 1, top: 0, height: 1, lunge: 0, hitStop: 0.02 };

/** Artefatos que mexem na luta. Os de moeda e de vida máxima ficam em Armory e GameState. */
export class ArtifactPowers {
  private readonly stop: () => void;

  constructor(
    private readonly worn: (id: ArtifactId) => boolean,
    /** Apaga a vela. Falso se já estava apagada. */
    private readonly snuff: () => boolean,
    private readonly owner: Combatant,
    private readonly system: CombatSystem,
    private readonly vitals: Vitals,
    private readonly bus: EventBus,
  ) {
    this.stop = bus.on('enemy:died', ({ coins }) => {
      if (coins <= 0 || !worn('fang')) return;
      vitals.heal(artifactById('fang').amount);
      this.stir('fang');
    });
  }

  destroy(): void {
    this.stop();
  }

  /** Parte da espera do dash que sobra. */
  get dashPace(): number {
    return this.scale('feather');
  }

  get grabPace(): number {
    return this.scale('claw');
  }

  get fervorScale(): number {
    return this.scale('chalice');
  }

  /** Perde vida. Com a vela acesa, o golpe que mataria deixa um resto. */
  suffer(damage: number): void {
    const { vitals } = this;
    if (damage >= vitals.health.current && this.worn('candle') && this.snuff()) {
      vitals.cling(artifactById('candle').amount);
      this.stir('candle');
    } else vitals.damage(damage);
  }

  /** Alguém o feriu: os espinhos saltam para os dois lados. */
  onHurt(): void {
    if (!this.worn('crown')) return;
    const { x, y } = this.owner;
    const struck = new Set<Combatant>();
    const attack = { ...BLOW, damage: artifactById('crown').amount };
    for (const direction of [-1, 1] as const) {
      const area = { x: direction === -1 ? x - THORN_REACH : x, y: y - 76, width: THORN_REACH, height: 84 };
      this.system.strike(
        { attacker: this.owner, attack, strength: 'light', critical: false, plain: true, direction, struck },
        area,
      );
    }
    this.stir('crown');
  }

  private scale(id: ArtifactId): number {
    return this.worn(id) ? artifactById(id).amount : 1;
  }

  private stir(id: ArtifactId): void {
    this.bus.emit('artifact:stirred', { id, x: this.owner.x, y: this.owner.y });
  }
}
