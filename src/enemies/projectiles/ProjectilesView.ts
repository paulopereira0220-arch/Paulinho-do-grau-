import Phaser from 'phaser';
import { TEXTURES } from '../../world/placeholderTextures';
import { Geyser } from './Geyser';
import type { Projectile } from './Projectile';
import { GEYSER_FRAMES, PROJECTILE_FRAME, PROJECTILE_FRAMES } from './projectileArt';
import type { Projectiles } from './Projectiles';

const MAX_SHOWN = 24;
/** Cor da luz e das faíscas de cada tiro. */
const GLOWS = { fireball: 0xff7a2a, shockwave: 0xff7a2a, skull: 0xc8e838, acid: 0xa8e020 } as const;

/** Desenha os projéteis reaproveitando as mesmas imagens. */
export class ProjectilesView {
  private readonly images: Phaser.GameObjects.Image[];
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly glows: Phaser.GameObjects.Image[];
  private time = 0;
  private nextSpark = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly projectiles: Projectiles,
  ) {
    this.images = Array.from({ length: MAX_SHOWN }, () => scene.add.image(0, 0, TEXTURES.projectile).setDepth(11));
    // O fogo ilumina o escuro em volta.
    this.glows = this.images.map(() =>
      scene.add.image(0, 0, TEXTURES.glow).setDepth(46).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff7a2a),
    );
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        lifespan: { min: 160, max: 380 },
        speedX: { min: -22, max: 22 },
        speedY: { min: -40, max: 8 },
        scale: { start: 1, end: 0 },
        tint: [0xff7a1a, 0xffb04a],
        maxAliveParticles: 40,
      })
      .setDepth(10);
  }

  render(dt: number, alpha: number): void {
    this.time += dt;
    this.nextSpark -= dt;
    const sparkNow = this.nextSpark <= 0;
    if (sparkNow) this.nextSpark = 0.04;
    const active = [...this.projectiles.active];
    this.images.forEach((image, i) => {
      const projectile = active[i];
      image.setVisible(projectile !== undefined);
      this.glows[i]!.setVisible(projectile !== undefined);
      if (!projectile) return;
      if (projectile instanceof Geyser) return this.placeGeyser(image, this.glows[i]!, projectile, sparkNow && dt > 0);
      this.place(image, projectile, alpha, sparkNow && dt > 0);
      const pulse = 1.5 + Math.sin(this.time * 18 + i) * 0.12;
      this.glows[i]!.setPosition(image.x, image.y)
        .setScale(pulse)
        .setTint(projectile.kind === 'geyser' ? 0xff7a2a : GLOWS[projectile.kind]);
    });
  }

  /** Antes de sair, o chão brilha e borbulha: é o aviso. */
  private placeGeyser(
    image: Phaser.GameObjects.Image,
    glow: Phaser.GameObjects.Image,
    { x, y, age, warning, progress, look }: Geyser,
    spark: boolean,
  ): void {
    const px = Math.round(x);
    const step = Math.min(GEYSER_FRAMES - 1, Math.max(0, Math.floor(progress * GEYSER_FRAMES)));
    const acid = look === 'acid';
    image
      .setVisible(age >= 0)
      .setTexture(acid ? TEXTURES.fiendShots : TEXTURES.geyser, acid ? `geyser-${step}` : `${step}`)
      .setPosition(px, y + 1)
      .setScale(1)
      .setOrigin(0.5, 1)
      .clearTint();
    const heat = age >= 0 ? 1 - progress : Math.max(0, warning);
    glow
      .setVisible(warning > 0 && heat > 0)
      .setPosition(px, y - 2)
      .setScale(0.5 + heat * 0.9, 0.3 + heat * 0.35)
      .setTint(age < 0 ? 0xff7a1e : acid ? 0xa8e020 : 0xff2a1a);
    if (spark && warning > 0 && age < 0) this.sparks.emitParticleAt(px + (Math.random() - 0.5) * 22, y - 3, 2);
  }

  private place(image: Phaser.GameObjects.Image, projectile: Projectile, alpha: number, spark: boolean): void {
    const { kind, previous, velocityX, team } = projectile;
    const x = Math.round(Phaser.Math.Linear(previous.x, projectile.x, alpha));
    const y = Math.round(Phaser.Math.Linear(previous.y, projectile.y, alpha));
    const frame = Math.floor(this.time * 14) % PROJECTILE_FRAMES;
    image
      .setTexture(kind === 'skull' || kind === 'acid' ? TEXTURES.fiendShots : TEXTURES.projectile, `${kind}-${frame}`)
      .setPosition(x, y)
      .setScale(velocityX < 0 ? -1 : 1, 1)
      // A onda nasce do chão; a bola de fogo é desenhada pelo meio.
      .setOrigin(0.5, kind === 'shockwave' ? 1 : PROJECTILE_FRAME.originY / PROJECTILE_FRAME.height);
    // Devolvida pelo aparo, fica avermelhada: agora é do Paulinho.
    if (team === 'player') image.setTint(0xff6a6a);
    else image.clearTint();
    if (spark) this.sparks.emitParticleAt(x, y - (kind === 'shockwave' ? 4 : 0), 1);
  }
}
