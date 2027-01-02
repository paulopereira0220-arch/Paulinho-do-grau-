import Phaser from 'phaser';
import { TEXTURES } from '../../world/placeholderTextures';
import { BEELZEBUB, LOOSE_FRAMES } from '../beelzebub/beelzebubArt';
import { WIDOW } from '../widow/widowArt';
import { AcidDrop } from './AcidDrop';
import { Geyser } from './Geyser';
import { Puddle } from './Puddle';
import type { DropLook, Projectile } from './Projectile';
import { GEYSER_FRAMES, PROJECTILE_FRAME, PROJECTILE_FRAMES } from './projectileArt';
import type { Projectiles } from './Projectiles';
import { snap } from '../../core/pixelSnap';

const MAX_SHOWN = 34;
/** Cor da luz e das faíscas de cada tiro. */
const GLOWS = {
  fireball: 0xff7a2a,
  shockwave: 0xff7a2a,
  skull: 0xc8e838,
  acid: 0xa8e020,
  fly: 0xff3a30,
  gore: 0xff2030,
  puddle: 0xa8e020,
  drop: 0xa8e020,
} as const;
/** Cor do chão quando a coluna sai. */
const COLUMNS = {
  blood: { texture: TEXTURES.geyser, prefix: '', glow: 0xff2a1a },
  acid: { texture: TEXTURES.fiendShots, prefix: 'geyser-', glow: 0xa8e020 },
  gold: { texture: WIDOW.gold, prefix: 'geyser-', glow: 0xffc848 },
} as const;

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
      image.setRotation(0);
      if (projectile instanceof Geyser) return this.placeGeyser(image, this.glows[i]!, projectile, sparkNow && dt > 0);
      if (projectile instanceof Puddle) return this.placePuddle(image, this.glows[i]!, projectile);
      if (projectile instanceof AcidDrop) return this.placeDrop(image, this.glows[i]!, projectile, alpha);
      if (projectile.kind === 'fly' || projectile.kind === 'gore') this.placeLoose(image, projectile, alpha, i);
      else this.place(image, projectile, alpha, sparkNow && dt > 0);
      const pulse = 1.5 + Math.sin(this.time * 18 + i) * 0.12;
      this.glows[i]!.setPosition(image.x, image.y)
        .setScale(projectile.kind === 'fly' ? pulse * 0.5 : pulse)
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
    const px = snap(x);
    const step = Math.min(GEYSER_FRAMES - 1, Math.max(0, Math.floor(progress * GEYSER_FRAMES)));
    const column = COLUMNS[look];
    image
      .setVisible(age >= 0)
      .setTexture(column.texture, `${column.prefix}${step}`)
      .setPosition(px, y + 1)
      .setScale(1)
      .setOrigin(0.5, 1)
      .clearTint();
    const heat = age >= 0 ? 1 - progress : Math.max(0, warning);
    glow
      .setVisible(warning > 0 && heat > 0)
      .setPosition(px, y - 2)
      .setScale(0.5 + heat * 0.9, 0.3 + heat * 0.35)
      .setTint(age < 0 ? 0xff7a1e : column.glow);
    if (spark && warning > 0 && age < 0) this.sparks.emitParticleAt(px + (Math.random() - 0.5) * 22, y - 3, 2);
  }

  private placePuddle(image: Phaser.GameObjects.Image, glow: Phaser.GameObjects.Image, puddle: Puddle): void {
    const { x, y, size, age } = puddle;
    image
      .setVisible(size > 0)
      .setTexture(WIDOW.acid, `puddle-${Math.floor(age * 7 + x) % 4}`)
      .setOrigin(0.5, 0.86)
      .setPosition(snap(x), y + 1)
      .setScale(size, 0.5 + size / 2)
      .clearTint();
    glow
      .setVisible(size > 0)
      .setPosition(x, y - 4)
      .setScale(1.3 * size, 0.55 * size)
      .setTint(GLOWS.puddle);
  }

  /** Antes de cair, o chão brilha no lugar: é o aviso. */
  private placeDrop(
    image: Phaser.GameObjects.Image,
    glow: Phaser.GameObjects.Image,
    { x, y, floor, age, warning, previous, look }: AcidDrop,
    alpha: number,
  ): void {
    image
      .setVisible(age >= 0)
      .setTexture(...this.dropLook(look, x))
      .setOrigin(look === 'blood' ? 1 : 0.5, look === 'blood' ? 0.5 : 1)
      // O pingo de sangue é o tiro do GIF de cabeça para baixo.
      .setRotation(look === 'blood' ? Math.PI / 2 : 0)
      .setPosition(snap(x), snap(Phaser.Math.Linear(previous.y, y, alpha)))
      .setScale(1)
      .clearTint();
    const heat = Math.min(1, Math.max(0, warning));
    glow
      .setVisible(heat > 0)
      .setPosition(x, floor - 2)
      .setScale(0.4 + heat * 0.5, 0.2 + heat * 0.2)
      .setTint(0xff7a1e);
  }

  private dropLook(look: DropLook, x: number): [texture: string, frame: string] {
    const frame = Math.abs(Math.floor(this.time * 12 + x)) % 4;
    return look === 'blood' ? [BEELZEBUB.sheet, `gore-${frame}`] : [WIDOW.acid, `drop-${frame}`];
  }

  /** Mosca e tiro de sangue, recortados dos GIFs do dono. O tiro aponta para onde vai; a mosca fica de pé. */
  private placeLoose(image: Phaser.GameObjects.Image, shot: Projectile, alpha: number, i: number): void {
    const { kind, previous, velocityX, velocityY = 0, team } = shot;
    const isFly = kind === 'fly';
    const count = isFly ? LOOSE_FRAMES.fly : LOOSE_FRAMES.gore;
    const sway = isFly ? Math.sin(this.time * 13 + i) * 2 : 0;
    image
      .setTexture(BEELZEBUB.sheet, `${kind}-${Math.floor(this.time * 17 + i) % count}`)
      .setPosition(
        snap(Phaser.Math.Linear(previous.x, shot.x, alpha)),
        snap(Phaser.Math.Linear(previous.y, shot.y, alpha) + sway),
      )
      .setOrigin(isFly ? 0.5 : 0.8, 0.5)
      .setScale(1)
      .setRotation(isFly ? 0 : Math.atan2(velocityY, velocityX));
    if (team === 'player') image.setTint(0xff9a9a);
    else image.clearTint();
  }

  private place(image: Phaser.GameObjects.Image, projectile: Projectile, alpha: number, spark: boolean): void {
    const { kind, previous, velocityX, team } = projectile;
    const x = snap(Phaser.Math.Linear(previous.x, projectile.x, alpha));
    const y = snap(Phaser.Math.Linear(previous.y, projectile.y, alpha));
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
