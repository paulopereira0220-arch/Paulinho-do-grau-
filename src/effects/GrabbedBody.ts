import type Phaser from 'phaser';
import { LAST_SLAM, victimPose, type GrabShape } from '../core/combat/grabScript';
import { combatConfig } from '../data';
import type { VictimPart } from '../enemies/sprites/victimParts';
import type { EventBus } from '../services/EventBus';
import type { BodyPart } from './bodyPart';
import { BrokenBody } from './BrokenBody';

const { cutAt } = combatConfig.grab;
/** O que voa em cada momento. O lado é para longe do Paulinho. */
const TEARS: readonly { at: number; part: VictimPart; vx: number; vy: number; size: number }[] = [
  { at: cutAt, part: 'legBack', vx: 95, vy: -170, size: 0.5 },
  { at: cutAt, part: 'legFront', vx: 55, vy: -90, size: 0.5 },
  { at: cutAt + 0.06, part: 'held', vx: 120, vy: -210, size: 0 },
  { at: LAST_SLAM, part: 'head', vx: 70, vy: -250, size: 1.1 },
];

export interface Victim {
  texture: string;
  parts: readonly BodyPart[];
  /** Quadril dentro da imagem: o corpo gira em volta dele. */
  hip: { x: number; y: number };
  /** Tamanho das pernas na tela. */
  legs: number;
  scale: number;
  shape: GrabShape;
}

/** Um inimigo nas mãos do Paulinho, feito dos pedaços do próprio desenho. Só desenho. */
export class GrabbedBody {
  private readonly body: BrokenBody<VictimPart>;
  private readonly owned: ReadonlySet<string>;
  private clock = 0;
  private nextSpurt = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly victim: Victim,
    bus: EventBus,
    solidAt: (x: number, y: number) => boolean,
  ) {
    const { texture, parts, hip, scale } = victim;
    this.owned = new Set(parts.map(({ name }) => name));
    this.body = new BrokenBody<VictimPart>(scene, texture, parts, hip, scale, 8.5, bus, solidAt);
  }

  /** `time` é o da cena; depois da última pancada, ele continua sozinho. */
  render(dt: number, { x, y, facing }: { x: number; y: number; facing: 1 | -1 }, time: number | null): void {
    const before = this.clock;
    this.clock = time ?? this.clock + dt;
    const { body, clock } = this;
    const { hip, tilt } = victimPose(clock, this.victim.legs, this.victim.shape);
    const shiver = clock < cutAt ? Math.round(Math.sin(clock * 60)) : 0;
    // Ele está de frente para o Paulinho, então cai para o lado em que olha.
    body.moveTo({ x: x - facing * hip.x + shiver, y: y + hip.y, facing, rotation: facing * tilt });
    for (const { at, part, vx, vy, size } of TEARS)
      if (this.owned.has(part) && before < at && clock >= at) body.rip(part, -facing * vx, vy, size);
    this.nextSpurt -= dt;
    if (clock >= cutAt && clock < LAST_SLAM + 0.3 && dt > 0 && this.nextSpurt <= 0) {
      this.nextSpurt = 0.07;
      body.bleed('legFront', 2, 0.6);
    }
    body.update(dt);
  }

  setAlpha(alpha: number): void {
    this.body.setAlpha(alpha);
  }

  destroy(): void {
    this.body.destroy();
  }
}
