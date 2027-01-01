import type Phaser from 'phaser';
import type { SwordConfig } from '../data';
import { heroParts, type HeroPart } from '../player/heroParts';
import { HERO_FRAME } from '../player/sprites/heroArt';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';
import { GRIPS, SHOP_TEXTURES, SWORD_FRAME } from '../weapons/swordArt';
import { BrokenBody } from './BrokenBody';

/** Puxões do demônio, em segundos depois de agarrar. O lado é para longe dele. */
export const TEARS: readonly { at: number; part: HeroPart; vx: number; vy: number; size: number }[] = [
  // A espada cai da mão assim que ele é erguido.
  { at: 0.45, part: 'sword', vx: 150, vy: -40, size: 0 },
  { at: 1.0, part: 'nearArm', vx: 190, vy: -250, size: 0.35 },
  { at: 1.45, part: 'farArm', vx: -230, vy: -300, size: 0.35 },
  { at: 1.95, part: 'nearLeg', vx: 150, vy: -120, size: 0.45 },
  { at: 2.1, part: 'farLeg', vx: 70, vy: -160, size: 0.45 },
  { at: 2.75, part: 'head', vx: 130, vy: -400, size: 0.7 },
  { at: 3.05, part: 'torso', vx: 210, vy: -90, size: 1.3 },
];
/** Depois do último puxão ele ruge. */
export const ROAR_AT = 3.3;
const END = 4.3;
/** A partir daqui um toque pula a cena. */
const SKIP_AT = 1.6;
const GRAB_TIME = 0.28;
const LIFT = 30;
const REACH = 47;

interface Holder {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  readonly holdTime?: number | null;
}

/** O chefe agarra o Paulinho, levanta e o desmembra. Só desenho: a vida já tinha acabado. */
export class Devouring {
  isOver = false;
  private readonly body: BrokenBody<HeroPart>;
  private from: { x: number; y: number } | null = null;
  private clock = 0;
  private nextSpurt = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly bus: EventBus,
    readonly holder: Holder,
    solidAt: (x: number, y: number) => boolean,
    sword: SwordConfig,
  ) {
    // Um pouco atrás do demônio, para a garra dele aparecer na frente.
    const feet = { x: HERO_FRAME.originX, y: HERO_FRAME.originY };
    this.body = new BrokenBody<HeroPart>(scene, TEXTURES.heroParts, heroParts(), feet, 1, 7.9, bus, solidAt);
    if (sword.price > 0) {
      const { guard: at, angle, scale } = GRIPS[0]!;
      const { width, guard } = SWORD_FRAME;
      this.body.replace(
        'sword',
        { texture: SHOP_TEXTURES.swords, frame: `${sword.id}-0`, origin: { x: guard / width, y: 0.5 } },
        { at, angle, scale, half: { x: 40, y: 7 } },
      );
    }
    this.body.setAlpha(0);
  }

  /** Já pegou? A partir daí o desenho comum do Paulinho some. */
  get hasGrabbed(): boolean {
    return this.from !== null;
  }

  render(dt: number, hero: { x: number; y: number }, skip: boolean): void {
    const { holder, body } = this;
    if (typeof holder.holdTime !== 'number') return;
    if (!this.from) {
      this.from = { ...hero };
      body.setAlpha(1);
      this.bus.emit('gore:rip', { ...hero, y: hero.y - 20, direction: holder.facing, size: 0.3 });
    }
    const before = this.clock;
    this.clock += dt;
    const { clock } = this;
    const grab = Math.min(1, clock / GRAB_TIME);
    const held = { x: holder.x + holder.facing * REACH, y: holder.y - LIFT };
    // Sacode com força e dá um tranco a cada pedaço arrancado.
    const last = TEARS.findLast(({ at }) => clock >= at)?.at ?? 0;
    const jerk = Math.max(0, 1 - (clock - last) * 5);
    const shake = clock > 0.4 ? Math.sin(clock * 34) * 3 : 0;
    body.moveTo({
      x: this.from.x + (held.x - this.from.x) * grab + shake + jerk * 6 * holder.facing,
      y: this.from.y + (held.y - this.from.y) * grab - jerk * 4,
      facing: holder.facing === 1 ? -1 : 1,
      rotation: (Math.sin(clock * 17) * 0.16 - 0.12) * holder.facing * grab,
    });
    for (const { at, part, vx, vy, size } of TEARS)
      if (before < at && clock >= at) body.rip(part, vx * holder.facing, vy, size);
    if (before < ROAR_AT && clock >= ROAR_AT) this.bus.emit('enemy:roar', holder);
    this.nextSpurt -= dt;
    if (clock < ROAR_AT && dt > 0 && this.nextSpurt <= 0) {
      this.nextSpurt = 0.07;
      body.bleed('torso', 1, 0.6);
      for (const { at, part, size } of TEARS) if (size > 0 && clock > at) body.bleed(part, 3, 0.9);
    }
    body.update(dt);
    if (clock >= END || (skip && clock >= SKIP_AT)) this.isOver = true;
  }
}
