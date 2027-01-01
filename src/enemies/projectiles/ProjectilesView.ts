import Phaser from 'phaser';
import { TEXTURES } from '../../world/placeholderTextures';
import type { Projectile } from './Projectile';
import { PROJECTILE_FRAME, PROJECTILE_FRAMES } from './projectileArt';
import type { Projectiles } from './Projectiles';

/** Desenha os projéteis reaproveitando as mesmas imagens. */
export class ProjectilesView {
  private readonly images: Phaser.GameObjects.Image[];
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private time = 0;
  private nextSpark = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly projectiles: Projectiles,
  ) {
    this.images = Array.from({ length: 8 }, () => scene.add.image(0, 0, TEXTURES.projectile).setDepth(11));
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
      if (projectile) this.place(image, projectile, alpha, sparkNow && dt > 0);
    });
  }

  private place(image: Phaser.GameObjects.Image, projectile: Projectile, alpha: number, spark: boolean): void {
    const { kind, previous, velocityX, team } = projectile;
    const x = Math.round(Phaser.Math.Linear(previous.x, projectile.x, alpha));
    const y = Math.round(Phaser.Math.Linear(previous.y, projectile.y, alpha));
    const frame = Math.floor(this.time * 14) % PROJECTILE_FRAMES;
    image
      .setFrame(`${kind}-${frame}`)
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
