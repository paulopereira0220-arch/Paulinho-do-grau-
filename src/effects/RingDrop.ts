import Phaser from 'phaser';
import { ringsConfig, type RingId } from '../data';
import type { EventBus } from '../services/EventBus';
import { LOOT_TEXTURES } from '../weapons/lootArt';
import { TEXTURES } from '../world/placeholderTextures';

const DEPTH = 12.6;
const GRAVITY = 520;
/** Salta do corpo e quica; depois sobe brilhando; por fim voa até a mão. */
const LOOSE = 1.3;
const SHOWN = 2.7;
const TRAVEL = 0.5;
const HOVER = 46;
const RAYS = 9;

interface Drop {
  id: RingId;
  tint: number;
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  image: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
}

/** O anel que o chefe deixa cair. É só a cena: quem vale é a marca do chefe no save. */
export class RingDrop {
  private drop: Drop | null = null;
  private readonly rays: Phaser.GameObjects.Graphics;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly stop: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {
    this.rays = scene.add
      .graphics()
      .setDepth(DEPTH - 0.2)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        speed: { min: 20, max: 130 },
        lifespan: { min: 300, max: 800 },
        scale: { start: 1.1, end: 0 },
        gravityY: -60,
        maxAliveParticles: 80,
      })
      .setDepth(DEPTH + 0.1);
    this.stop = bus.on('ring:dropped', ({ id, x, y, side }) => this.start(id, x, y, side));
  }

  render(dt: number, hero: { x: number; y: number }): void {
    const { drop } = this;
    this.rays.clear();
    if (!drop) return;
    drop.time += dt;
    const { time, tint } = drop;
    if (time < LOOSE) this.bounce(drop, dt);
    const rise = Phaser.Math.Easing.Cubic.Out(Phaser.Math.Clamp((time - LOOSE) / 0.7, 0, 1));
    const pull = Phaser.Math.Clamp((time - SHOWN) / TRAVEL, 0, 1) ** 2;
    const x = Phaser.Math.Linear(drop.x, hero.x, pull);
    const y = Phaser.Math.Linear(drop.y - 12 - rise * HOVER + Math.sin(time * 4) * 2 * rise, hero.y - 32, pull);
    const size = (0.34 + rise * 0.3) * (1 - pull * 0.6);
    drop.image.setPosition(x, y).setScale(size);
    if (time < LOOSE) drop.image.rotation += drop.vx * dt * 0.06;
    else drop.image.rotation *= 0.86;
    drop.glow.setPosition(x, y).setScale(1.1 + rise * 1.3 + Math.sin(time * 9) * 0.1);
    this.shine(x, y, tint, rise * (1 - pull), time);
    if (Math.random() < dt * 22 * (0.3 + rise)) this.sparks.emitParticleAt(x, y, 1);
    if (pull < 1) return;
    this.sparks.emitParticleAt(hero.x, hero.y - 32, 40);
    this.clear();
    this.bus.emit('ring:won', { id: drop.id });
  }

  destroy(): void {
    this.stop();
    this.drop = null;
  }

  private start(id: RingId, x: number, y: number, side: 1 | -1): void {
    this.clear();
    const tint = parseInt(ringsConfig.find((ring) => ring.id === id)!.tone.slice(1), 16);
    this.sparks.setParticleTint(tint);
    this.drop = {
      id,
      tint,
      time: 0,
      x,
      y: y - 30,
      // Salta para o lado do Paulinho e sai da frente do portal.
      vx: side * 120,
      vy: -260,
      image: this.scene.add.image(x, y, LOOT_TEXTURES.rings, id).setDepth(DEPTH),
      glow: this.scene.add
        .image(x, y, TEXTURES.glow)
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH - 0.1),
    };
  }

  private bounce(drop: Drop, dt: number): void {
    drop.vy += GRAVITY * dt;
    if (this.solidAt(drop.x + drop.vx * dt, drop.y)) drop.vx *= -0.5;
    if (drop.vy > 0 && this.solidAt(drop.x, drop.y + drop.vy * dt + 2)) {
      drop.vy *= -0.45;
      drop.vx *= 0.6;
    }
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
  }

  /** Raios de luz girando atrás do anel. */
  private shine(x: number, y: number, tint: number, strength: number, time: number): void {
    if (strength <= 0.02) return;
    for (let i = 0; i < RAYS; i++) {
      const angle = time * 0.7 + (i / RAYS) * Math.PI * 2;
      const length = (40 + (i % 3) * 16) * strength;
      const spread = 0.09 + (i % 2) * 0.05;
      this.rays
        .fillStyle(tint, 0.2 * strength)
        .fillTriangle(
          x,
          y,
          x + Math.cos(angle - spread) * length,
          y + Math.sin(angle - spread) * length,
          x + Math.cos(angle + spread) * length,
          y + Math.sin(angle + spread) * length,
        );
    }
  }

  private clear(): void {
    this.drop?.image.destroy();
    this.drop?.glow.destroy();
    this.drop = null;
  }
}
