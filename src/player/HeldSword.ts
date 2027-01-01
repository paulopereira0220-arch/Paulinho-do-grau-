import Phaser from 'phaser';
import type { SwordConfig } from '../data';
import { STARTING_SWORD } from '../services/GameState';
import { GRIPS, SHOP_TEXTURES, SWORD_FRAME } from '../weapons/swordArt';
import { TEXTURES } from '../world/placeholderTextures';
import { HERO_FRAME } from './sprites/heroArt';

type Aura = SwordConfig['aura'];
/** Para onde vão as faíscas de cada espada: negativo sobe, positivo cai. */
const DRIFT: Record<Aura, number> = {
  energy: -30,
  fire: -150,
  leaf: 60,
  sparkle: -12,
  kernel: 120,
  bubble: -50,
  web: 40,
  drop: 220,
  petal: 45,
  magic: -60,
  smoke: -110,
  blood: 320,
  dust: 90,
  duality: -40,
};
const SPARKS_PER_SECOND = 15;

export interface HeroPlace {
  frame: number;
  x: number;
  y: number;
  facing: 1 | -1;
  stretch: number;
  alpha: number;
  flash: boolean;
}

/** A espada da loja na mão do Paulinho. A inicial já vem no desenho dele, e aí isto fica escondido. */
export class HeldSword {
  private readonly image: Phaser.GameObjects.Image;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private time = 0;
  private nextSpark = 0;

  constructor(
    scene: Phaser.Scene,
    private sword: SwordConfig,
  ) {
    const { width, guard } = SWORD_FRAME;
    this.image = scene.add
      .image(0, 0, SHOP_TEXTURES.swords, `${sword.id}-0`)
      .setOrigin(guard / width, 0.5)
      .setVisible(false);
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        speed: { min: 4, max: 22 },
        lifespan: { min: 250, max: 620 },
        scale: { start: 0.8, end: 0 },
        maxAliveParticles: 24,
      })
      .setDepth(10.6);
    this.equip(sword);
  }

  equip(sword: SwordConfig): void {
    this.sword = sword;
    const { main, light, dark } = sword.colors;
    const color = (hex: string) => Phaser.Display.Color.HexStringToColor(hex).color;
    this.sparks.setParticleTint(color(main));
    this.sparks.updateConfig({ tint: [color(main), color(light), color(dark)], gravityY: DRIFT[sword.aura] });
    if (!this.isShown) this.hide();
  }

  hide(): void {
    this.image.setVisible(false);
  }

  render({ frame, x, y, facing, stretch, alpha, flash }: HeroPlace, dt: number): void {
    if (!this.isShown) return;
    this.time += dt;
    const { guard, angle, scale, layer } = GRIPS[frame]!;
    const step = Math.floor(this.time * SWORD_FRAME.fps) % SWORD_FRAME.count;
    const hand = {
      x: x + ((guard.x - HERO_FRAME.originX) * facing) / stretch,
      y: y + (guard.y - HERO_FRAME.originY) * stretch,
    };
    this.image
      .setVisible(true)
      .setFrame(`${this.sword.id}-${step}`)
      .setPosition(hand.x, hand.y)
      .setScale(scale * facing, scale)
      .setRotation(angle * facing)
      .setDepth(layer === 'behind' ? 9.9 : 10.2)
      .setAlpha(alpha);
    if (flash) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    this.nextSpark -= dt;
    if (this.nextSpark > 0 || dt === 0) return;
    this.nextSpark = 1 / SPARKS_PER_SECOND;
    const along = (0.15 + Math.random() * 0.85) * (SWORD_FRAME.width - SWORD_FRAME.guard) * scale;
    this.sparks.emitParticleAt(hand.x + Math.cos(angle) * along * facing, hand.y + Math.sin(angle) * along, 1);
  }

  destroy(): void {
    this.image.destroy();
    this.sparks.destroy();
  }

  private get isShown(): boolean {
    return this.sword.id !== STARTING_SWORD;
  }
}
