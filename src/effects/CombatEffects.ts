import Phaser from 'phaser';
import { combatConfig, effectsConfig } from '../data';
import type { Enemy } from '../enemies/Enemy';
import type { EventBus, GameEvents } from '../services/EventBus';
import { STARTING_SWORD } from '../services/GameState';
import { smooth } from '../world/cameraMath';
import { TEXTURES } from '../world/placeholderTextures';
import { viewOf } from '../core/GameCamera';
import { Blood } from './Blood';
import { DIGIT_FRAME } from './effectArt';
import { RiftPipeline } from './RiftPipeline';
import { snap } from '../core/pixelSnap';

const VIOLET = 0x8a3ffc;
const CRITICAL = 0xffd23e;
/** Cor das faíscas de cada tiro que se desfaz. */
const BURSTS = { fireball: 0xff8a2a, skull: 0xd8c890, acid: 0xb4e028, fly: 0x726483, gore: 0xe61326 } as const;

/** O fundo escurece enquanto o golpe especial acontece. */
const SPECIAL_GLOOM = 0.7;
const ACHE_COLORS = { burn: 0xff9a2e, poison: 0xe060d0, chill: 0x9ae6ff } as const;
const CUT_HEIGHT = combatConfig.dimensional.attack.top + combatConfig.dimensional.attack.height / 2;

interface FloatingNumber {
  digits: Phaser.GameObjects.Image[];
  life: number;
  x: number;
  y: number;
  text: string;
  scale: number;
}

interface Rift {
  x: number;
  y: number;
  facing: 1 | -1;
  range: number;
}

/** Tudo o que pisca, treme e voa no combate. Só escuta eventos; não muda nenhuma regra. */
export class CombatEffects {
  private readonly cancel: (() => void)[];
  private readonly numbers: FloatingNumber[];
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly blood: Blood;
  private nextDrip = 0;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly shade: Phaser.GameObjects.Rectangle;
  private nextNumber = 0;
  private charge: (Rift & { time: number; seconds: number }) | null = null;
  private rift: (Rift & { life: number }) | null = null;
  private pipeline: RiftPipeline | null = null;
  private gloom = 0;
  private shakeTime = 0;
  private shakePixels = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: EventBus,
    solidAt: (x: number, y: number) => boolean,
  ) {
    this.blood = new Blood(scene, solidAt);
    this.numbers = Array.from({ length: 10 }, () => ({
      digits: Array.from({ length: 3 }, () => scene.add.image(0, 0, TEXTURES.digits).setDepth(30).setVisible(false)),
      life: 0,
      x: 0,
      y: 0,
      text: '',
      scale: 1,
    }));
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        speed: { min: 50, max: 190 },
        lifespan: { min: 120, max: 340 },
        scale: { start: 1, end: 0 },
        gravityY: 320,
        maxAliveParticles: effectsConfig.maxParticles,
      })
      .setDepth(13);
    this.graphics = scene.add.graphics().setDepth(14);
    // Fica entre o cenário e os personagens: escurece só o fundo.
    this.shade = scene.add.rectangle(0, 0, 1, 1, 0x0a0418).setOrigin(0).setScrollFactor(0).setDepth(7).setAlpha(0);
    this.cancel = [
      bus.on('player:attack', (attack) => this.onAttack(attack)),
      bus.on('combat:hit', (hit) => this.onHit(hit)),
      bus.on('combat:parried', ({ x, y }) => {
        this.burst(x, y, 0xffffff, 16);
        this.shake('heavy');
      }),
      bus.on('combat:blocked', ({ x, y }) => {
        this.burst(x, y, 0xc8d4dc, 8);
        this.shake('light');
      }),
      bus.on('projectile:burst', ({ x, y, look }) => this.burst(x, y, BURSTS[look], 14)),
      bus.on('enemy:slam', ({ x, y, small }) => {
        this.burst(x, y - 4, 0xb8a888, small ? 10 : 20);
        this.shake(small ? 'heavy' : 'dimensional');
      }),
      bus.on('combat:posture-broken', ({ x, y }) => this.burst(x, y, 0xe8edf2, 14)),
      bus.on('enemy:died', ({ x, y, direction, gore }) => {
        this.burst(x, y, 0xbfae86, 12);
        if (gore > 0) this.blood.gore(x, y, direction, gore);
      }),
      bus.on('gore:spray', ({ x, y, direction, count, power }) => this.blood.spray(x, y, direction, count, power)),
      bus.on('gore:rip', ({ x, y, direction, size }) => {
        this.blood.gore(x, y, direction, size);
        this.shake(size > 1.2 ? 'critical' : 'execution');
      }),
      bus.on('grab:cut', ({ x, y, direction }) => {
        this.blood.spray(x, y - 10, direction, effectsConfig.blood.heavy, 1);
        this.shake('execution');
      }),
      bus.on('grab:slam', ({ x, y, last }) => {
        const { execution, heavy } = effectsConfig.blood;
        // O sangue sobe para os dois lados, como na referência do dono.
        for (const side of [-1, 1] as const) this.blood.spray(x, y - 5, side, (last ? execution : heavy) / 2, 1.1);
        this.burst(x, y - 3, 0xb8a888, last ? 18 : 9);
        this.shake(last ? 'dimensional' : 'execution');
      }),
      bus.on('enemy:roar', () => this.shake('roar')),
      bus.on('horde:birth', ({ x, y }) => {
        this.blood.spray(x, y - 30, 1, 8, 1);
        this.shake('heavy');
      }),
      bus.on('portal:opened', ({ x, y }) => {
        this.burst(x, y - 50, 0xffa040, 30);
        this.shake('roar');
      }),
      bus.on('enemy:geyser', ({ x, y, look }) => {
        if (look === 'acid') this.burst(x, y - 30, BURSTS.acid, 12);
        else this.blood.spray(x, y - 40, 1, 10, 1);
        if (look === 'gold') this.burst(x, y - 30, 0xffd060, 12);
        this.shake('heavy');
      }),
      bus.on('dimensional:charge', (charge) => {
        // As espadas da loja têm a própria preparação, em SpecialsView.
        if (charge.id === STARTING_SWORD) this.charge = { ...charge, y: charge.y + CUT_HEIGHT, time: 0 };
        this.gloom = charge.seconds + 0.1;
      }),
      bus.on('special:cast', () => {
        this.gloom = SPECIAL_GLOOM;
        this.shake('dimensional');
      }),
      bus.on('special:beat', ({ id }) => this.shake(id === 'witch' ? 'heavy' : 'execution')),
      bus.on('sword:blast', () => this.shake('execution')),
      bus.on('combat:ache', ({ x, y, amount, kind }) => this.showNumber(x, y - 20, amount, ACHE_COLORS[kind], 1)),
      bus.on('dimensional:end', () => (this.charge = null)),
    ];
  }

  /** Deslocamento do tremor neste quadro, para a câmera somar. */
  get shakeOffset(): { x: number; y: number } {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const reach = this.shakePixels;
    return {
      x: Math.round(Phaser.Math.FloatBetween(-reach, reach)),
      y: Math.round(Phaser.Math.FloatBetween(-reach, reach) * 0.6),
    };
  }

  /** Inimigos muito feridos vão pingando por onde passam. */
  drip(enemies: readonly Enemy[], dt: number): void {
    this.nextDrip -= dt;
    if (this.nextDrip > 0) return;
    this.nextDrip = effectsConfig.blood.dripEvery;
    for (const { bleeds, health, hurtbox } of enemies) {
      if (!bleeds || health.isEmpty || health.current > health.max * effectsConfig.blood.woundedAt) continue;
      const x = hurtbox.x + Math.random() * hurtbox.width;
      this.blood.spray(x, hurtbox.y + hurtbox.height * 0.6, 1, 1, 0.15);
    }
  }

  render(dt: number): void {
    this.blood.update(dt);
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    for (const number of this.numbers) this.renderNumber(number, dt);
    this.graphics.clear();
    this.renderCharge(dt);
    this.renderRift(dt);
    this.renderShade(dt);
  }

  destroy(): void {
    for (const stop of this.cancel) stop();
    this.stopWarp();
  }

  /** O rastro da espada já vem no desenho do Paulinho; aqui só entra a fenda do Corte Dimensional. */
  private onAttack({ name, x, y, facing, range }: GameEvents['player:attack']): void {
    if (name !== 'dimensional') return;
    this.charge = null;
    this.rift = { x, y: y + CUT_HEIGHT, facing, range, life: effectsConfig.riftTime };
    this.startWarp();
    this.shake('dimensional');
  }

  private onHit({ x, y, amount, critical, strength, target, direction, bleeds }: GameEvents['combat:hit']): void {
    const onPlayer = target === 'player';
    const color = onPlayer ? 0xff5a4a : critical ? CRITICAL : 0xffffff;
    this.showNumber(x, y - 14, amount, color, critical ? effectsConfig.criticalNumberScale : effectsConfig.numberScale);
    this.burst(x, y, strength === 'dimensional' ? VIOLET : color, critical ? 20 : 9);
    if (bleeds)
      this.blood.spray(x, y, direction, effectsConfig.blood[onPlayer ? 'player' : strength], critical ? 1.3 : 1);
    this.shake(onPlayer ? 'hurt' : strength);
    if (critical && strength !== 'dimensional') this.shake('critical');
  }

  private burst(x: number, y: number, tint: number, count: number): void {
    this.sparks.setParticleTint(tint);
    this.sparks.explode(count, x, y);
  }

  private shake(kind: keyof typeof effectsConfig.shake): void {
    const { time, pixels } = effectsConfig.shake[kind];
    this.shakeTime = Math.max(this.shakeTime, time);
    this.shakePixels = this.shakeTime > time ? Math.max(this.shakePixels, pixels) : pixels;
  }

  private showNumber(x: number, y: number, amount: number, color: number, scale: number): void {
    const number = this.numbers[this.nextNumber]!;
    this.nextNumber = (this.nextNumber + 1) % this.numbers.length;
    // Um leve desvio evita que golpes seguidos escrevam um número em cima do outro.
    Object.assign(number, {
      life: effectsConfig.numberTime,
      x: x + ((this.nextNumber % 3) - 1) * 8,
      y,
      scale,
      text: String(Math.min(999, amount)),
    });
    number.digits.forEach((image, i) => {
      const digit = number.text[i];
      image
        .setVisible(digit !== undefined)
        .setScale(scale)
        .setTint(color);
      if (digit !== undefined) image.setFrame(digit);
    });
  }

  private renderNumber(number: FloatingNumber, dt: number): void {
    if (number.life <= 0) return;
    number.life -= dt;
    const progress = 1 - Math.max(0, number.life) / effectsConfig.numberTime;
    const step = (DIGIT_FRAME.width - 1) * number.scale;
    const rise = effectsConfig.numberRise * (1 - (1 - progress) ** 2);
    number.digits.forEach((image, i) => {
      if (i >= number.text.length) return;
      image
        .setPosition(snap(number.x + (i - (number.text.length - 1) / 2) * step), snap(number.y - rise))
        .setAlpha(progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1);
      if (number.life <= 0) image.setVisible(false);
    });
  }

  /** Linha fina que marca onde o corte vai passar. */
  private renderCharge(dt: number): void {
    if (!this.charge) return;
    const { x, y, facing, range, seconds } = this.charge;
    this.charge.time += dt;
    const progress = Math.min(1, this.charge.time / seconds);
    const from = snap(x + facing * 7);
    const length = Math.round(range * Math.min(1, progress * 2.5));
    const left = facing === 1 ? from : from - length;
    this.graphics.fillStyle(0xffffff, 0.35 + progress * 0.6).fillRect(left, Math.round(y), length, 1);
    this.graphics.fillStyle(VIOLET, 0.25 + progress * 0.35).fillRect(left, Math.round(y) - 1, length, 3);
    // Energia correndo pela espada, que ficou para trás.
    const radius = 2 + progress * 5 + (Math.floor(this.charge.time * 30) % 2);
    this.graphics.fillStyle(VIOLET, 0.8).fillCircle(x - facing * 34, y + 14, radius);
    this.graphics.fillStyle(0xffffff, 0.9).fillCircle(x - facing * 34, y + 14, radius * 0.45);
  }

  private renderShade(dt: number): void {
    this.gloom = Math.max(0, this.gloom - dt);
    const target = this.charge || this.rift || this.gloom > 0 ? effectsConfig.riftDarkness : 0;
    const alpha = smooth(this.shade.alpha, target, 0.07, dt);
    this.shade.setSize(this.scene.scale.width, this.scene.scale.height).setAlpha(alpha < 0.01 ? 0 : alpha);
  }

  /** A fenda: violeta com borda branca, abre de uma vez e se fecha. */
  private renderRift(dt: number): void {
    if (!this.rift) return;
    this.rift.life -= dt;
    if (this.rift.life <= 0) {
      this.rift = null;
      this.stopWarp();
      return;
    }
    const { x, y, facing, range, life } = this.rift;
    const open = life / effectsConfig.riftTime;
    const start = x + facing * 7;
    const half = effectsConfig.riftHeight * open ** 1.5;
    const shape = (size: number) => {
      const points: Phaser.Types.Math.Vector2Like[] = [];
      const count = 12;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const bump = Math.sin(t * Math.PI) ** 0.6 * size * (i % 2 ? 1 : 0.72);
        points.push({ x: start + facing * range * t, y: y - bump });
      }
      for (let i = count; i >= 0; i--) {
        const t = i / count;
        const bump = Math.sin(t * Math.PI) ** 0.6 * size * (i % 2 ? 0.72 : 1);
        points.push({ x: start + facing * range * t, y: y + bump });
      }
      return points as Phaser.Math.Vector2[];
    };
    this.graphics.fillStyle(0xffffff).fillPoints(shape(half + 2), true);
    this.graphics.fillStyle(VIOLET).fillPoints(shape(half), true);
    this.graphics.fillStyle(0x2a0a52).fillPoints(shape(half * 0.6), true);
    this.updateWarp(open);
  }

  private startWarp(): void {
    const { renderer } = this.scene.game;
    if (this.pipeline || !(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
    this.scene.cameras.main.setPostPipeline(RiftPipeline);
    const found = this.scene.cameras.main.getPostPipeline(RiftPipeline);
    this.pipeline = (Array.isArray(found) ? found[0] : found) as RiftPipeline;
  }

  private updateWarp(open: number): void {
    if (!this.pipeline || !this.rift) return;
    const camera = this.scene.cameras.main;
    const view = viewOf(this.scene);
    const from = (this.rift.x - camera.scrollX) / view.width;
    const to = from + (this.rift.facing * this.rift.range) / view.width;
    this.pipeline.start = Math.min(from, to);
    this.pipeline.end = Math.max(from, to);
    this.pipeline.line = 1 - (this.rift.y - camera.scrollY) / view.height;
    this.pipeline.shift = (effectsConfig.riftShift * open * this.rift.facing) / view.width;
  }

  private stopWarp(): void {
    if (!this.pipeline) return;
    this.scene.cameras.main.removePostPipeline(RiftPipeline.KEY);
    this.pipeline = null;
  }
}
