import type Phaser from 'phaser';
import { effectsConfig } from '../data';
import { TEXTURES } from '../world/placeholderTextures';
import { TILE_SIZE } from '../world/roomData';
import { BLOOD_FRAME, DROP_KINDS, GIBS, SMEAR_KINDS, STAIN_KINDS } from './bloodArt';
import { snap } from '../core/pixelSnap';

const GRAVITY = 720;
const config = effectsConfig.blood;
const range = (min: number, max: number) => min + Math.random() * (max - min);
const pick = (count: number) => Math.floor(Math.random() * count);

interface Flying {
  image: Phaser.GameObjects.Image;
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Gib extends Flying {
  spin: number;
  resting: boolean;
  nextDrip: number;
}

/** Sangue que voa, bate no cenário e fica. Tudo é reaproveitado: as manchas mais velhas dão lugar às novas. */
export class Blood {
  private readonly drops: Flying[];
  private readonly gibs: Gib[];
  private readonly stains: Phaser.GameObjects.Image[];
  private readonly pools: { image: Phaser.GameObjects.Image; size: number; target: number }[];
  private nextDrop = 0;
  private nextGib = 0;
  private nextStain = 0;
  private nextPool = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {
    const create = (depth: number) => scene.add.image(0, 0, TEXTURES.blood, 'drop-0').setDepth(depth).setVisible(false);
    const still = { alive: false, x: 0, y: 0, vx: 0, vy: 0 };
    this.drops = Array.from({ length: config.maxDrops }, () => ({ image: create(13), ...still }));
    this.gibs = Array.from({ length: config.maxGibs }, () => ({
      image: create(9),
      ...still,
      spin: 0,
      resting: false,
      nextDrip: 0,
    }));
    this.stains = Array.from({ length: config.maxStains }, () => create(4));
    this.pools = Array.from({ length: 12 }, () => ({ image: create(4), size: 0, target: 0 }));
  }

  /** Jato na direção do golpe. */
  spray(x: number, y: number, direction: number, count: number, power = 1): void {
    for (let i = 0; i < count; i++) {
      const drop = this.drops[this.nextDrop]!;
      this.nextDrop = (this.nextDrop + 1) % this.drops.length;
      const side = Math.random() < 0.78 ? direction : -direction;
      Object.assign(drop, {
        alive: true,
        x: x + range(-4, 4),
        y: y + range(-7, 7),
        vx: side * range(30, 230) * power,
        vy: range(-250, 40) * power,
      });
      drop.image.setFrame(`drop-${pick(DROP_KINDS)}`).setVisible(true);
    }
  }

  /** O corpo se parte: pedaços, um jato para todo lado e uma poça que cresce. */
  gore(x: number, y: number, direction: number, size: number): void {
    this.spray(x, y, direction, Math.round(config.death * size), 1.25);
    for (let i = 0; i < Math.round(config.gibs * size); i++) {
      const gib = this.gibs[this.nextGib]!;
      this.nextGib = (this.nextGib + 1) % this.gibs.length;
      Object.assign(gib, {
        alive: true,
        resting: false,
        x: x + range(-6, 6),
        y: y + range(-10, 4),
        vx: direction * range(-40, 170),
        vy: range(-300, -110),
        spin: range(-14, 14),
        nextDrip: 0,
      });
      gib.image
        .setFrame(GIBS[(i + pick(2)) % GIBS.length]!)
        .setVisible(true)
        .setOrigin(0.5)
        .setScale(size > 1.5 ? 2 : 1.3);
    }
    const floor = this.floorBelow(x, y);
    if (floor === null) return;
    const pool = this.pools[this.nextPool]!;
    this.nextPool = (this.nextPool + 1) % this.pools.length;
    Object.assign(pool, { size: 0.2, target: 1.3 + size * 0.5 });
    pool.image
      .setFrame(`stain-${STAIN_KINDS - 1}`)
      .setOrigin(0.5, 0)
      .setPosition(Math.round(x), floor)
      .setVisible(true);
  }

  update(dt: number): void {
    for (const drop of this.drops) if (drop.alive) this.fly(drop, dt);
    for (const gib of this.gibs) if (gib.alive && !gib.resting) this.tumble(gib, dt);
    for (const pool of this.pools) {
      if (pool.size >= pool.target) continue;
      pool.size = Math.min(pool.target, pool.size + dt * 0.9);
      pool.image.setScale(pool.size, 1);
    }
  }

  private fly(drop: Flying, dt: number): void {
    const { x, y } = drop;
    drop.vy += GRAVITY * dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.image.setPosition(snap(drop.x), snap(drop.y));
    if (!this.solidAt(drop.x, drop.y)) return;
    drop.alive = false;
    drop.image.setVisible(false);
    if (this.solidAt(drop.x, y)) this.splashWall(drop.x, y, drop.vx);
    else if (drop.vy > 0) this.splashFloor(x, drop.y);
  }

  private tumble(gib: Gib, dt: number): void {
    const { x, y } = gib;
    gib.vy += GRAVITY * dt;
    gib.x += gib.vx * dt;
    gib.y += gib.vy * dt;
    gib.image.rotation += gib.spin * dt;
    gib.nextDrip -= dt;
    if (gib.nextDrip <= 0) {
      gib.nextDrip = 0.09;
      this.spray(gib.x, gib.y, Math.sign(gib.vx) || 1, 1, 0.25);
    }
    if (this.solidAt(gib.x, y)) {
      gib.x = x;
      gib.vx *= -0.4;
    }
    if (this.solidAt(gib.x, gib.y)) {
      gib.y = gib.vy > 0 ? this.topOf(gib.x, gib.y) - 2 : y;
      if (gib.vy > 90) this.splashFloor(gib.x, gib.y + 4);
      gib.resting = gib.vy > 0 && gib.vy < 110;
      gib.vy *= -0.34;
      gib.vx *= 0.55;
      gib.spin *= 0.5;
    }
    gib.image.setPosition(snap(gib.x), snap(gib.y));
  }

  private splashFloor(x: number, y: number): void {
    const image = this.stain(`stain-${pick(STAIN_KINDS - 2)}`);
    image
      .setOrigin(0.5, 0)
      .setPosition(Math.round(x), this.topOf(x, y))
      .setFlipX(Math.random() < 0.5);
  }

  /** Topo do chão em que a gota entrou. Em aparelhos lentos ela pode afundar mais de um tile num quadro. */
  private topOf(x: number, y: number): number {
    let top = Math.floor(y / TILE_SIZE) * TILE_SIZE;
    for (let i = 0; i < 4 && this.solidAt(x, top - 1); i++) top -= TILE_SIZE;
    return top;
  }

  private splashWall(x: number, y: number, vx: number): void {
    const edge = vx > 0 ? Math.floor(x / TILE_SIZE) * TILE_SIZE : Math.ceil(x / TILE_SIZE) * TILE_SIZE;
    this.stain(`smear-${pick(SMEAR_KINDS)}`)
      .setOrigin(0.5, 2 / BLOOD_FRAME.height)
      .setPosition(edge + (vx > 0 ? 2 : -2), Math.round(y));
  }

  private stain(frame: string): Phaser.GameObjects.Image {
    const image = this.stains[this.nextStain]!;
    this.nextStain = (this.nextStain + 1) % this.stains.length;
    return image.setFrame(frame).setVisible(true);
  }

  private floorBelow(x: number, y: number): number | null {
    for (let ty = Math.floor(y / TILE_SIZE); ty < y / TILE_SIZE + 8; ty++) {
      if (this.solidAt(x, ty * TILE_SIZE + 1)) return ty * TILE_SIZE;
    }
    return null;
  }
}
