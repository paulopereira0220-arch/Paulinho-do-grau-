import type Phaser from 'phaser';
import { snap } from '../core/pixelSnap';
import type { SwordConfig } from '../data';
import { BEELZEBUB, EATEN_FRAMES } from '../enemies/beelzebub/beelzebubArt';
import { skeletonParts, type Bone } from '../enemies/widow/widowArt';
import { heroParts } from '../player/heroParts';
import { HERO_FRAME } from '../player/sprites/heroArt';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';
import { BrokenBody } from './BrokenBody';
import { holdEquipped, type DeathScene, type Holder } from './deathScene';
import { FlyCloud } from './FlyCloud';
import { COLLAPSE } from './skeletonFall';

/** Passos da cena, em segundos depois que as moscas chegam nele. */
const COVER = 0.55;
const DROP_SWORD = 0.7;
const EAT = { from: 0.8, to: 3.1 } as const;
/** As moscas voltam para o dono, e o esqueleto fica em pé sozinho por um instante. */
const LEAVE = 3.3;
const FALL = 4.3;
const LAUGH = 4.7;
const END = 6;
/** A partir daqui um toque pula a cena. */
const SKIP_AT = 1.4;
const FLIES = 34;
/** Elas o levantam do chão enquanto comem. */
const LIFT = 22;

/** As moscas cobrem o Paulinho, levantam o corpo dele e comem tudo, até sobrarem só os ossos. */
export class Feasting implements DeathScene {
  isOver = false;
  private readonly sword: BrokenBody<'sword'>;
  private readonly bones: BrokenBody<Bone>;
  private readonly flesh: Phaser.GameObjects.Image;
  private readonly cloud: FlyCloud;
  private from: { x: number; y: number } | null = null;
  private clock = 0;
  private nextBite = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly bus: EventBus,
    readonly holder: Holder,
    solidAt: (x: number, y: number) => boolean,
    sword: SwordConfig,
  ) {
    const feet = { x: HERO_FRAME.originX, y: HERO_FRAME.originY };
    const blade = heroParts().filter(({ name }) => name === 'sword');
    this.bones = new BrokenBody<Bone>(scene, BEELZEBUB.skeleton, skeletonParts(), feet, 1, 10.3, bus, solidAt);
    this.flesh = scene.add
      .image(0, 0, BEELZEBUB.eaten, '0')
      .setOrigin(feet.x / HERO_FRAME.width, feet.y / HERO_FRAME.height)
      .setDepth(10.4)
      .setVisible(false);
    this.sword = new BrokenBody<'sword'>(scene, TEXTURES.heroParts, blade, feet, 1, 10.5, bus, solidAt);
    holdEquipped(this.sword, sword);
    this.cloud = new FlyCloud(scene, FLIES, [10.2, 10.7]);
    this.sword.setAlpha(0);
    this.bones.setAlpha(0);
  }

  get hasGrabbed(): boolean {
    return this.from !== null;
  }

  get showsRemains(): boolean {
    return this.clock >= EAT.from;
  }

  render(dt: number, hero: { x: number; y: number }, skip: boolean): void {
    const { holder, bus } = this;
    if (typeof holder.holdTime !== 'number') return;
    if (!this.from) {
      this.from = { ...hero };
      this.sword.setAlpha(1);
      this.flesh.setVisible(true);
      bus.emit('enemy:buzz');
    }
    const before = this.clock;
    this.clock += dt;
    const { clock, from } = this;
    const passed = (at: number) => before < at && clock >= at;
    const eaten = Math.min(1, Math.max(0, (clock - EAT.from) / (EAT.to - EAT.from)));
    const covered = Math.min(1, clock / COVER);
    // Ele se debate, cada vez mais fraco.
    const fight = clock > COVER && clock < LEAVE ? 2.2 * (1 - eaten * 0.85) : 0;
    const lift = LIFT * covered * Math.min(1, Math.max(0, 1 - (clock - LEAVE) / 0.18));
    const place = {
      x: from.x + Math.sin(clock * 43) * fight,
      y: from.y - lift + Math.sin(clock * 31) * fight * 0.6,
      facing: holder.facing === 1 ? -1 : 1,
      rotation: Math.sin(clock * 17) * 0.05 * fight,
    } as const;
    this.bones.setAlpha(eaten > 0 ? 1 : 0);
    this.bones.moveTo(place);
    this.sword.moveTo(place);
    this.flesh
      .setFrame(`${Math.round(eaten * (EATEN_FRAMES - 1))}`)
      .setPosition(snap(place.x), snap(place.y))
      .setScale(place.facing, 1)
      .setRotation(place.rotation)
      .setVisible(eaten < 1);
    if (passed(DROP_SWORD)) this.sword.rip('sword', 90 * holder.facing, -50, 0);
    for (const at of [EAT.from, 1.6, 2.4]) if (passed(at)) bus.emit('enemy:buzz');
    if (passed(EAT.from + 0.3))
      bus.emit('gore:rip', { x: place.x, y: place.y - 50, direction: holder.facing, size: 1.4 });
    if (clock >= FALL)
      for (const { at, bone, vx, vy } of COLLAPSE)
        if (passed(FALL + at)) this.bones.rip(bone, vx * place.facing, vy, 0);
    if (passed(FALL + 0.1)) bus.emit('gore:spray', { ...from, direction: holder.facing, count: 14, power: 0.8 });
    if (passed(LAUGH)) bus.emit('enemy:roar', holder);
    this.bite(dt, place, eaten);
    this.fly(dt, place, covered);
    this.sword.update(dt);
    this.bones.update(dt);
    if (clock >= END || (skip && clock >= SKIP_AT)) this.isOver = true;
  }

  private bite(dt: number, { x, y }: { x: number; y: number }, eaten: number): void {
    this.nextBite -= dt;
    if (dt <= 0 || this.nextBite > 0 || eaten <= 0 || eaten >= 1) return;
    this.nextBite = 0.07;
    const direction = Math.random() < 0.5 ? -1 : 1;
    const spot = { x: x + (Math.random() - 0.5) * 26, y: y - 8 - Math.random() * 52 };
    this.bus.emit('gore:spray', { ...spot, direction, count: 3, power: 0.7 });
  }

  /** Saem do dono, cobrem o Paulinho e depois voltam. */
  private fly(dt: number, { x, y }: { x: number; y: number }, covered: number): void {
    const { holder, clock } = this;
    const away = Math.min(1, Math.max(0, (clock - LEAVE) / 0.5));
    const go = covered * (1 - away);
    const spread = { x: 64 - 38 * go, y: 50 - 14 * go };
    const at = { x: holder.x + (x - holder.x) * go, y: holder.y - 84 + (y - 34 - holder.y + 84) * go };
    this.cloud.render(dt, at, spread, Math.min(1, clock * 4));
  }
}
