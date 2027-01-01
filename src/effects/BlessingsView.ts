import Phaser from 'phaser';
import type { Echo } from '../blessings/BlessingPowers';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';
import { SACRED_FRAME } from '../world/sacredArt';

type Place = { x: number; y: number };
const JADE = 0x7dffce;
const PALE = 0xe6fff5;
const STIR_TINTS = { mercy: 0xff5a4a, harvest: 0xb06bff } as const;
const DEPTH = 9.3;

/** Desenho do que as bênçãos fazem na luta: onda, almas, fenda e aura. Nenhuma regra mora aqui. */
export class BlessingsView {
  private readonly souls = new Map<Echo, Phaser.GameObjects.Image>();
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly aura: Phaser.GameObjects.Image;
  /** Clarão que corre junto com a onda. */
  private readonly wave: Phaser.GameObjects.Image;
  private readonly flash: Phaser.GameObjects.Image;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly cancel: (() => void)[];
  private flashLeft = 0;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: EventBus,
    private readonly player: { readonly echoes: readonly Echo[]; readonly damageScale: number },
  ) {
    this.graphics = scene.add.graphics().setDepth(DEPTH);
    const glow = (depth: number) =>
      scene.add.image(0, 0, TEXTURES.glow).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.aura = glow(7.5).setTint(0xff2418);
    this.flash = glow(DEPTH + 0.1);
    this.wave = glow(DEPTH - 0.1)
      .setTint(JADE)
      .setScale(1.9);
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        speed: { min: 30, max: 170 },
        lifespan: { min: 220, max: 620 },
        scale: { start: 1.2, end: 0 },
        gravityY: -120,
        maxAliveParticles: 120,
      })
      .setDepth(DEPTH + 0.2);
    this.cancel = [
      bus.on('blessing:echo', ({ id, x, y }) => {
        if (id === 'toll') this.burst(x, y - 8, JADE, 10);
      }),
      bus.on('blessing:burst', ({ x, y }) => {
        this.burst(x, y - 34, JADE, 34);
        this.shine(x, y - 34, JADE);
      }),
      bus.on('blessing:stirred', ({ id, x, y }) => {
        const tint = id === 'mercy' ? STIR_TINTS.mercy : STIR_TINTS.harvest;
        this.burst(x, y - 30, tint, 22);
        this.shine(x, y - 30, tint);
      }),
      bus.on('relic:taken', ({ x, y }) => this.burst(x, y - 50, 0xffb070, 30)),
    ];
  }

  render(dt: number, alpha: number, hero: Place): void {
    this.time += dt;
    const { echoes, damageScale } = this.player;
    for (const [echo, image] of this.souls) {
      if (echoes.includes(echo)) continue;
      image.destroy();
      this.souls.delete(echo);
    }
    this.graphics.clear();
    this.wave.setVisible(false);
    for (const echo of echoes) {
      if (echo.blessing.id === 'toll') this.drawToll(echo, Phaser.Math.Linear(echo.previousX, echo.x, alpha));
      else if (echo.blessing.id === 'trail') this.drawSoul(echo);
      else this.drawScar(echo);
    }
    // A Última Hora acende uma aura de sangue, no ritmo do coração.
    this.aura.setVisible(damageScale > 1);
    if (this.aura.visible) {
      const beat = Math.abs(Math.sin(this.time * 5));
      this.aura
        .setPosition(hero.x, hero.y - 28)
        .setAlpha(0.3 + beat * 0.25)
        .setScale(2 + beat * 0.4);
      if (Math.random() < dt * 14)
        this.burst(hero.x + (Math.random() - 0.5) * 26, hero.y - Math.random() * 46, 0xff3a24, 1);
    }
    this.flashLeft = Math.max(0, this.flashLeft - dt * 3.6);
    this.flash
      .setVisible(this.flashLeft > 0)
      .setAlpha(this.flashLeft)
      .setScale(2 + (1 - this.flashLeft) * 4);
  }

  destroy(): void {
    for (const stop of this.cancel) stop();
  }

  private burst(x: number, y: number, tint: number, count: number): void {
    this.sparks.setParticleTint(tint);
    this.sparks.emitParticleAt(x, y, count);
  }

  private shine(x: number, y: number, tint: number): void {
    this.flash.setPosition(x, y).setTint(tint);
    this.flashLeft = 1;
  }

  /** Onda de som: três meias-luas que correm pelo chão. */
  private drawToll({ facing, y, age, life, blessing }: Echo, x: number): void {
    const fade = Math.min(1, age / 0.05) * Math.min(1, (life - age) / 0.15);
    for (let i = 0; i < 4; i++) {
      const height = blessing.height * (1 - i * 0.17);
      const cx = x - facing * (i * 11 + 6);
      const color = i === 0 ? PALE : JADE;
      this.graphics.lineStyle(i === 0 ? 7 : 5, color, fade * (1 - i * 0.24));
      this.graphics.beginPath();
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const px = cx + facing * (Math.sin(t * Math.PI) * 19 - t * 6);
        const py = y - t * height;
        if (k === 0) this.graphics.moveTo(px, py);
        else this.graphics.lineTo(px, py);
      }
      this.graphics.strokePath();
    }
    this.wave
      .setVisible(true)
      .setPosition(x, y - 20)
      .setAlpha(fade * 0.55);
    this.graphics.fillStyle(JADE, fade * 0.5).fillRect(x - (facing > 0 ? 44 : 0), y - 2, 44, 2);
    if (Math.random() < 0.35) this.burst(x, y - Math.random() * blessing.height, JADE, 1);
  }

  /** Alma que fica para trás no dash. */
  private drawSoul(echo: Echo): void {
    let image = this.souls.get(echo);
    if (!image) {
      image = this.scene.add
        .image(echo.x, echo.y, TEXTURES.sacred, 'soul')
        .setOrigin(SACRED_FRAME.originX / SACRED_FRAME.width, SACRED_FRAME.originY / SACRED_FRAME.height)
        .setDepth(DEPTH)
        .setFlipX(echo.facing < 0);
      this.souls.set(echo, image);
    }
    const t = echo.age / echo.life;
    image
      .setPosition(echo.x + Math.sin(echo.age * 9 + echo.x) * 2, echo.y - 4 - t * 12)
      .setScale(0.9 + t * 0.25, 1.05 + t * 0.3)
      .setAlpha(Math.min(1, echo.age / 0.06) * Math.min(1, (1 - t) * 1.6) * 0.9);
  }

  /** Fenda no ar: treme, abre e explode. */
  private drawScar({ x, y, age, blessing, facing }: Echo): void {
    const open = age / blessing.life;
    const half = blessing.width / 2;
    const burst = open >= 1;
    const wide = burst ? 20 : 1.5 + open * open * 7;
    const edge = (side: number, size: number) =>
      Array.from({ length: 13 }, (_, i) => {
        const t = (i / 12) * 2 - 1;
        const jag = Math.sin(i * 7.3 + Math.floor(this.time * 24)) * (burst ? 5 : 1.4 + open * 2);
        return new Phaser.Math.Vector2(
          x + t * half * facing,
          y - 34 - t * 15 + side * (size * (1 - t * t) + (Math.abs(t) < 1 ? Math.abs(jag) : 0)),
        );
      });
    for (const [size, color, strength] of [
      [wide + 4, 0x1f6b58, 0.55],
      [wide, JADE, 0.9],
      [wide * 0.45, PALE, 1],
    ] as const)
      this.graphics.fillStyle(color, strength).fillPoints([...edge(-1, size), ...edge(1, size).reverse()], true);
    if (!burst && Math.random() < 0.3 + open * 0.5)
      this.burst(x + (Math.random() - 0.5) * blessing.width, y - 34, JADE, 1);
  }
}
