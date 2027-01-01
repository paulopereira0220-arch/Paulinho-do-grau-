import type Phaser from 'phaser';
import type { SwordConfig } from '../data';
import {
  FX_ORIGIN,
  MELT_FRAMES,
  skeletonParts,
  WIDOW,
  WIDOW_ART,
  WIDOW_FX,
  type Bone,
} from '../enemies/widow/widowArt';
import { heroParts } from '../player/heroParts';
import { HERO_FRAME } from '../player/sprites/heroArt';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';
import { BrokenBody } from './BrokenBody';
import { holdEquipped, type DeathScene, type Holder } from './deathScene';

/** Passos da cena, em segundos depois que as veias de ouro o prendem. */
const BIND_TIME = 0.4;
const DROP_SWORD = 0.55;
export const POUR = { from: 0.95, to: 3.35 } as const;
const MELT = { from: 1.1, to: 3.2 } as const;
/** As veias o soltam: o esqueleto fica em pé sozinho por um instante, e depois desmonta. */
const RELEASE = 3.6;
const FALL = 4.5;
export const SCREAM_AT = 5.1;
const END = 6.4;
/** A partir daqui um toque pula a cena. */
const SKIP_AT = 1.6;
/** Distância dela até ele, e o quanto as veias o levantam. */
const REACH = 100;
const LIFT = 14;

/** Como cada osso cai. */
const COLLAPSE: readonly { at: number; bone: Bone; vx: number; vy: number }[] = [
  { at: 0, bone: 'farArm', vx: -40, vy: -60 },
  { at: 0.05, bone: 'nearArm', vx: 70, vy: -50 },
  { at: 0.1, bone: 'ribs', vx: 12, vy: -30 },
  { at: 0.12, bone: 'skull', vx: 46, vy: -170 },
  { at: 0.16, bone: 'pelvis', vx: -14, vy: -20 },
  { at: 0.2, bone: 'nearLeg', vx: 34, vy: -30 },
  { at: 0.22, bone: 'farLeg', vx: -30, vy: -30 },
];

/** A Viúva prende o Paulinho com as veias de ouro e vomita ácido em cima dele, até sobrarem só os ossos. */
export class Melting implements DeathScene {
  isOver = false;
  private readonly sword: BrokenBody<'sword'>;
  private readonly bones: BrokenBody<Bone>;
  private readonly flesh: Phaser.GameObjects.Image;
  private readonly back: Phaser.GameObjects.Image;
  private readonly front: Phaser.GameObjects.Image;
  private readonly jet: Phaser.GameObjects.Image;
  private readonly puddle: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private from: { x: number; y: number } | null = null;
  private clock = 0;
  private nextDrip = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly bus: EventBus,
    readonly holder: Holder,
    solidAt: (x: number, y: number) => boolean,
    sword: SwordConfig,
  ) {
    const feet = { x: HERO_FRAME.originX, y: HERO_FRAME.originY };
    const blade = heroParts().filter(({ name }) => name === 'sword');
    const effect = (depth: number) =>
      scene.add.image(0, 0, WIDOW.fx).setOrigin(FX_ORIGIN.x, FX_ORIGIN.y).setDepth(depth).setVisible(false);
    this.back = effect(10.2);
    this.bones = new BrokenBody<Bone>(scene, WIDOW.skeleton, skeletonParts(), feet, 1, 10.3, bus, solidAt);
    this.flesh = scene.add
      .image(0, 0, WIDOW.melt, '0')
      .setOrigin(feet.x / HERO_FRAME.width, feet.y / HERO_FRAME.height)
      .setDepth(10.4)
      .setVisible(false);
    this.sword = new BrokenBody<'sword'>(scene, TEXTURES.heroParts, blade, feet, 1, 10.5, bus, solidAt);
    holdEquipped(this.sword, sword);
    this.jet = effect(10.6);
    this.front = effect(10.7);
    this.puddle = scene.add.image(0, 0, WIDOW.acid, 'puddle-0').setOrigin(0.5, 0.86).setDepth(10.1).setVisible(false);
    this.glow = scene.add
      .image(0, 0, TEXTURES.glow)
      .setDepth(46)
      .setTint(0xa8e020)
      .setBlendMode('ADD')
      .setVisible(false);
    this.sword.setAlpha(0);
    this.bones.setAlpha(0);
  }

  get hasGrabbed(): boolean {
    return this.from !== null;
  }

  get showsRemains(): boolean {
    return this.clock >= POUR.to;
  }

  render(dt: number, hero: { x: number; y: number }, skip: boolean): void {
    const { holder, bus } = this;
    if (typeof holder.holdTime !== 'number') return;
    if (!this.from) {
      this.from = { ...hero };
      this.sword.setAlpha(1);
      this.flesh.setVisible(true);
      bus.emit('enemy:geyser', { x: hero.x, y: holder.y, look: 'gold' });
    }
    const before = this.clock;
    this.clock += dt;
    const { clock } = this;
    const passed = (at: number) => before < at && clock >= at;
    const bound = Math.min(1, clock / BIND_TIME);
    const melted = Math.min(1, Math.max(0, (clock - MELT.from) / (MELT.to - MELT.from)));
    const pouring = clock >= POUR.from && clock < POUR.to;
    // Ele se debate preso, cada vez mais fraco.
    const fight = clock > BIND_TIME && clock < FALL ? (1 - melted * 0.75) * (pouring ? 2.4 : 1.2) : 0;
    const lift = LIFT * Math.min(1, Math.max(0, 1 - (clock - RELEASE) / 0.15));
    const held = { x: holder.x + holder.facing * REACH, y: holder.y - lift };
    const place = {
      x: this.from.x + (held.x - this.from.x) * bound + Math.sin(clock * 41) * fight,
      y: this.from.y + (held.y - this.from.y) * bound + Math.sin(clock * 29) * fight * 0.5,
      facing: holder.facing === 1 ? -1 : 1,
      rotation: Math.sin(clock * 19) * 0.03 * fight,
    } as const;
    this.bones.setAlpha(melted > 0 ? 1 : 0);
    this.bones.moveTo(place);
    this.sword.moveTo(place);
    this.flesh
      .setFrame(`${Math.round(melted * (MELT_FRAMES - 1))}`)
      .setPosition(Math.round(place.x), Math.round(place.y))
      .setScale(place.facing, 1)
      .setRotation(place.rotation)
      .setVisible(melted < 1);
    if (passed(DROP_SWORD)) this.sword.rip('sword', 90 * holder.facing, -50, 0);
    if (passed(POUR.from)) bus.emit('enemy:geyser', { x: held.x, y: holder.y - 30, look: 'acid' });
    if (clock >= FALL)
      for (const { at, bone, vx, vy } of COLLAPSE)
        if (passed(FALL + at)) this.bones.rip(bone, vx * place.facing, vy, 0);
    if (passed(FALL + 0.1)) bus.emit('gore:spray', { ...held, direction: holder.facing, count: 14, power: 0.8 });
    if (passed(SCREAM_AT)) bus.emit('enemy:roar', holder);
    this.renderEffects(held.x, pouring, melted);
    this.nextDrip -= dt;
    if (pouring && dt > 0 && this.nextDrip <= 0) {
      this.nextDrip = 0.09;
      const y = held.y - 50 * (1 - melted) - 6;
      bus.emit('gore:spray', { x: place.x, y, direction: Math.random() < 0.5 ? -1 : 1, count: 3, power: 0.6 });
      bus.emit('projectile:burst', { x: place.x + (Math.random() - 0.5) * 24, y: y - 4, look: 'acid' });
    }
    this.sword.update(dt);
    this.bones.update(dt);
    if (clock >= END || (skip && clock >= SKIP_AT)) this.isOver = true;
  }

  private renderEffects(x: number, pouring: boolean, melted: number): void {
    const { holder, clock } = this;
    const show = (image: Phaser.GameObjects.Image, frame: string, visible: boolean) =>
      image
        .setFrame(frame)
        .setPosition(Math.round(holder.x), Math.round(holder.y))
        .setScale(holder.facing * WIDOW_ART.scale, WIDOW_ART.scale)
        .setVisible(visible);
    // As veias sobem, apertam e depois voltam para o chão.
    const grip = clock < RELEASE ? clock / BIND_TIME : 1 - (clock - RELEASE) / 0.25;
    const last = WIDOW_FX.coilBack[1] - 1;
    const step = grip >= 1 ? 2 + (Math.floor(clock * 5) % 2) : Math.max(0, Math.floor(grip * last));
    show(this.back, `coilBack-${step}`, grip > 0);
    show(this.front, `coilFront-${step}`, grip > 0);
    show(this.jet, `pour-${Math.floor(clock * 14) % WIDOW_FX.pour[1]}`, pouring);
    const pool = Math.min(1, Math.max(0, (clock - POUR.from) / 1.2));
    this.puddle
      .setVisible(pool > 0)
      .setFrame(`puddle-${Math.floor(clock * 7) % 4}`)
      .setPosition(Math.round(x), holder.y + 1)
      .setScale(0.3 + pool * 1.2, 0.5 + pool * 0.6);
    this.glow
      .setVisible(pool > 0)
      .setPosition(x, holder.y - 30)
      .setScale(2 + Math.sin(clock * 23) * 0.15)
      .setAlpha(pouring ? 0.8 : 0.35 * (1 - melted * 0.3));
  }
}
