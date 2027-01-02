import type Phaser from 'phaser';
import { gripPoint, LAST_SLAM, liftAt } from '../core/combat/grabScript';
import { combatConfig } from '../data';
import { TEXTURES } from '../world/placeholderTextures';
import type { Grab } from './PlayerCombat';
import { HERO_FRAME } from './sprites/heroArt';
import { snap } from '../core/pixelSnap';

const { cutAt, fallenAt, missTime } = combatConfig.grab;
/** Quadros da cena: espada para trás, corte de lado, curvado e de pé com a espada no ombro. */
const WINDUP = [20, 21, 22] as const;
const CUT = [23, 24, 25] as const;
const CUT_TIME = 0.16;
const STOOP = { frame: 26, shoulder: { x: 72, y: 62 } } as const;
const RISE = { frame: 12, shoulder: { x: 70, y: 51 } } as const;
const STAND_UP = 57;
/** Quanto ele pisa à frente quando levanta a cabeça do inimigo. */
const STEP = 5;
/** A mão sai do ombro um pouco antes de o corpo cair e volta logo depois da última pancada. */
const REACH_TIME = 0.14;
const LET_GO = LAST_SLAM + 0.16;

const pick = (frames: readonly number[], progress: number): number =>
  frames[Math.min(frames.length - 1, Math.floor(progress * frames.length))]!;

/** Quadro do Paulinho em cada momento do agarrão. */
export function grabFrame({ time, captive }: Readonly<Grab>): { frame: number; shift: number } {
  if (!captive) return { frame: STOOP.frame, shift: 0 };
  if (time < cutAt) return { frame: pick(WINDUP, Math.sqrt(time / cutAt)), shift: 0 };
  if (time < cutAt + CUT_TIME) return { frame: pick(CUT, (time - cutAt) / CUT_TIME), shift: 0 };
  if (time > LET_GO + 0.14) return { frame: STAND_UP, shift: 0 };
  const lift = liftAt(time);
  return lift > 0.45 ? { frame: RISE.frame, shift: STEP } : { frame: STOOP.frame, shift: Math.round(lift * STEP) };
}

/** A mão livre, que segura a cabeça do inimigo. É o braço do próprio desenho, só girado. */
export class GrabArm {
  private readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.image = scene.add.image(0, 0, TEXTURES.heroArm).setOrigin(0.05, 0.5).setDepth(10.5).setVisible(false);
  }

  hide(): void {
    this.image.setVisible(false);
  }

  render(grab: Readonly<Grab> | null, x: number, y: number, facing: 1 | -1): void {
    const reach = grab ? this.reachAt(grab) : 0;
    this.image.setVisible(reach > 0);
    if (!grab || reach <= 0) return;
    const { frame, shift } = grabFrame(grab);
    const { shoulder } = frame === RISE.frame ? RISE : STOOP;
    const from = { x: shoulder.x - HERO_FRAME.originX + shift, y: shoulder.y - HERO_FRAME.originY };
    let angle = 0;
    let length: number = this.image.width;
    if (grab.captive) {
      const grip = gripPoint(grab.time, grab.captive.grabShape);
      const dx = Math.abs(grab.captive.x - x) + grip.x - from.x;
      const dy = grip.y - from.y;
      angle = Math.atan2(dy, dx);
      length = Math.min(this.image.width * 1.3, Math.max(this.image.width * 0.7, Math.hypot(dx, dy)));
    }
    this.image
      .setPosition(snap(x) + from.x * facing, snap(y) + from.y)
      .setScale(((length * reach) / this.image.width) * facing, 1)
      .setRotation(angle * facing);
  }

  destroy(): void {
    this.image.destroy();
  }

  /** De 0 (recolhida) a 1 (esticada). */
  private reachAt({ time, captive }: Readonly<Grab>): number {
    if (!captive) return Math.sin(Math.min(1, time / missTime) * Math.PI) ** 0.5;
    if (time > LET_GO) return 0;
    return Math.min(1, Math.max(0, (time - fallenAt + REACH_TIME) / REACH_TIME));
  }
}
