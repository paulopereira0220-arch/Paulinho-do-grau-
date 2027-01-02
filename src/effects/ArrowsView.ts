import Phaser from 'phaser';
import { artifactById } from '../artifacts/artifacts';
import { combatConfig, type BowId } from '../data';
import type { EventBus } from '../services/EventBus';
import type { Arrow } from '../weapons/Arrows';
import { bowById } from '../weapons/bows';
import { ARROW_FRAME, lootFrame, LOOT_TEXTURES } from '../weapons/lootArt';
import { TEXTURES } from '../world/placeholderTextures';

const SCALE = 0.75;
const DEPTH = 9.6;
const RING_TIME = 0.34;
const hex = (color: string) => parseInt(color.slice(1), 16);

/** Desenho das flechas, das explosões e do brilho dos artefatos. Nenhuma regra mora aqui. */
export class ArrowsView {
  private readonly images = new Map<Arrow, { arrow: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }>();
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly waves: Phaser.GameObjects.Graphics;
  private readonly cancel: (() => void)[];
  private rings: { x: number; y: number; time: number; radius: number; tint: number }[] = [];
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: EventBus,
    private readonly arrows: () => readonly Arrow[],
  ) {
    this.waves = scene.add.graphics().setDepth(DEPTH + 0.3);
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        speed: { min: 20, max: 150 },
        lifespan: { min: 160, max: 480 },
        scale: { start: 1, end: 0 },
        gravityY: 120,
        maxAliveParticles: 110,
      })
      .setDepth(DEPTH + 0.4);
    const spray = (bow: BowId, x: number, y: number, count: number) =>
      this.burst(x, y, bowById(bow)!.colors.main, count);
    this.cancel = [
      bus.on('arrow:shot', ({ bow, x, y, facing }) => spray(bow, x + 34 * facing, y, 7)),
      bus.on('arrow:hit', ({ bow, x, y }) => spray(bow, x, y, 9)),
      bus.on('arrow:stuck', ({ bow, x, y }) => spray(bow, x, y, 4)),
      bus.on('arrow:blast', ({ bow, x, y }) => {
        spray(bow, x, y, 26);
        this.ring(x, y, combatConfig.bow.blastRadius, bowById(bow)!.colors.main);
      }),
      bus.on('artifact:stirred', ({ id, x, y }) => {
        const { tone } = artifactById(id);
        this.burst(x, y - 30, tone, id === 'fang' ? 10 : 24);
        if (id !== 'fang') this.ring(x, y - 30, 70, tone);
      }),
    ];
  }

  render(dt: number, alpha: number, hero: { x: number; y: number }): void {
    this.time += dt;
    const active = this.arrows();
    for (const [arrow, { arrow: image, glow }] of this.images) {
      if (active.includes(arrow)) continue;
      image.destroy();
      glow.destroy();
      this.images.delete(arrow);
    }
    const frame = lootFrame(this.time);
    for (const arrow of active) {
      const { arrow: image, glow } = this.images.get(arrow) ?? this.add(arrow);
      const x = Phaser.Math.Linear(arrow.previous.x, arrow.x, arrow.stuck === null ? alpha : 1);
      const y = Phaser.Math.Linear(arrow.previous.y, arrow.y, arrow.stuck === null ? alpha : 1);
      const fade = arrow.stuck === null ? 1 : Math.min(1, arrow.stuck / 0.4);
      image
        .setFrame(`${arrow.bow.id}-${frame}`)
        .setPosition(x, y)
        .setRotation(Math.atan2(arrow.vy, arrow.vx))
        // Nos primeiros passos ela ainda está saindo de trás da mão.
        .setVisible(arrow.stuck !== null || Math.hypot(x - hero.x, y - hero.y + 35) > 26)
        .setAlpha(fade);
      glow.setPosition(x, y).setAlpha(arrow.stuck === null ? 0.45 : 0);
    }
    this.drawRings(dt);
  }

  destroy(): void {
    for (const stop of this.cancel) stop();
  }

  private add(arrow: Arrow) {
    const { width, head } = ARROW_FRAME;
    const pair = {
      arrow: this.scene.add
        .image(0, 0, LOOT_TEXTURES.arrows)
        .setOrigin(head / width, 0.5)
        .setScale(SCALE)
        .setDepth(DEPTH),
      glow: this.scene.add
        .image(0, 0, TEXTURES.glow)
        .setTint(hex(arrow.bow.colors.main))
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.5)
        .setDepth(DEPTH - 0.1),
    };
    this.images.set(arrow, pair);
    return pair;
  }

  private burst(x: number, y: number, tint: string, count: number): void {
    this.sparks.setParticleTint(hex(tint));
    this.sparks.emitParticleAt(x, y, count);
  }

  private ring(x: number, y: number, radius: number, tint: string): void {
    this.rings.push({ x, y, radius, tint: hex(tint), time: 0 });
  }

  private drawRings(dt: number): void {
    this.waves.clear();
    for (const ring of this.rings) {
      ring.time += dt;
      const t = Math.min(1, ring.time / RING_TIME);
      this.waves
        .fillStyle(ring.tint, 0.28 * (1 - t))
        .fillCircle(ring.x, ring.y, ring.radius * Math.sqrt(t))
        .lineStyle(3 * (1 - t) + 1, ring.tint, 1 - t)
        .strokeCircle(ring.x, ring.y, ring.radius * Math.sqrt(t));
    }
    this.rings = this.rings.filter(({ time }) => time < RING_TIME);
  }
}
