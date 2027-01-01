import Phaser from 'phaser';
import type { GameState } from '../services/GameState';
import { hasNews } from './dialogue';
import { TEXTURES } from './placeholderTextures';
import { BELL_FRAME, RINGER_FRAMES, SACRED_FRAME, type SACRED_FRAMES } from './sacredArt';

type Place = { x: number; y: number };
type Image = Phaser.GameObjects.Image;
const JADE = 0x7dffce;
const DEPTH = 4;
/** Altura da viga onde o sino fica pendurado. */
const BEAM = 55;
/** Distância em que o sino sente o Paulinho. */
const NEAR = 90;

/** Desenho da sineira, do sino da bênção ou da relíquia. As regras ficam em Exploration. */
export interface SacredView {
  render(dt: number, hero: Place): void;
}

const addSacred = (scene: Phaser.Scene, { x, y }: Place, frame: (typeof SACRED_FRAMES)[number]): Image =>
  scene.add
    .image(x, y, TEXTURES.sacred, frame)
    .setOrigin(SACRED_FRAME.originX / SACRED_FRAME.width, SACRED_FRAME.originY / SACRED_FRAME.height)
    .setDepth(DEPTH);

const addGlow = (scene: Phaser.Scene, x: number, y: number, tint: number, size: number): Image =>
  scene.add.image(x, y, TEXTURES.glow).setTint(tint).setScale(size).setBlendMode(Phaser.BlendModes.ADD).setDepth(7.6);

/** Partículas que sobem devagar em volta de algo sagrado. */
class Motes {
  private readonly images: { image: Image; phase: number; side: number }[];

  constructor(
    scene: Phaser.Scene,
    private readonly place: Place,
    private readonly width: number,
    private readonly height: number,
    tint: number,
    count = 10,
  ) {
    this.images = Array.from({ length: count }, (_, i) => ({
      image: scene.add.image(place.x, place.y, TEXTURES.spark).setTint(tint).setDepth(7.8),
      phase: i / count,
      side: ((i * 37) % 100) / 50 - 1,
    }));
  }

  render(time: number, strength: number): void {
    for (const { image, phase, side } of this.images) {
      const t = (time * 0.22 + phase) % 1;
      image
        .setPosition(
          this.place.x + side * this.width + Math.sin(time * 1.7 + phase * 20) * 4,
          this.place.y - t * this.height,
        )
        .setScale(0.9 * (1 - t))
        .setAlpha(Math.sin(t * Math.PI) * strength);
    }
  }
}

/** A velha sineira cega. Ela vira o ouvido para onde ele está. */
export class RingerView implements SacredView {
  private readonly image: Image;
  private readonly news: Image;
  private readonly glow: Image;
  private time = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly place: Place,
    private readonly state: GameState,
  ) {
    this.glow = addGlow(scene, place.x, place.y - 46, 0x9fd8c0, 2.6).setAlpha(0.16);
    this.image = addSacred(scene, place, 'ringer-0').setDepth(DEPTH + 0.1);
    this.news = scene.add
      .image(place.x, place.y - 84, TEXTURES.shrineBell, 'on')
      .setScale(0.4)
      .setDepth(7.9);
  }

  render(dt: number, hero: Place): void {
    this.time += dt;
    const { time } = this;
    this.image.setFrame(`ringer-${Math.floor(time * 5) % RINGER_FRAMES}`);
    if (Math.abs(hero.x - this.place.x) > 12) this.image.setFlipX(hero.x < this.place.x);
    // O sininho em cima dela avisa que há conversa nova.
    this.news
      .setVisible(hasNews(this.state))
      .setY(this.place.y - 86 + Math.sin(time * 3) * 2)
      .setRotation(Math.sin(time * 6) * 0.22);
    this.glow.setAlpha(0.16 + Math.sin(time * 2.1) * 0.03);
  }
}

/** Sino rachado: balança e chama; depois da bênção, fica calado. */
export class ShrineView implements SacredView {
  private readonly bell: Image;
  private readonly glow: Image;
  private readonly motes: Motes;
  private readonly rings: Phaser.GameObjects.Graphics;
  private time = 0;
  private wasSilent: boolean;
  /** Força do balanço, e o clarão de quando a bênção sai. */
  private swing = 0.06;
  private flash = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly place: Place,
    private readonly isSilent: () => boolean,
  ) {
    const { x, y } = place;
    this.glow = addGlow(scene, x, y - 32, JADE, 3.2);
    this.bell = scene.add
      .image(x, y - BEAM, TEXTURES.shrineBell, 'on')
      .setOrigin(BELL_FRAME.originX / BELL_FRAME.width, BELL_FRAME.originY / BELL_FRAME.height)
      .setDepth(DEPTH + 0.1);
    addSacred(scene, place, 'arch').setDepth(DEPTH + 0.2);
    this.motes = new Motes(scene, place, 26, 76, 0xb8ffe0);
    this.rings = scene.add.graphics().setDepth(7.7).setBlendMode(Phaser.BlendModes.ADD);
    this.wasSilent = isSilent();
  }

  render(dt: number, hero: Place): void {
    this.time += dt;
    const silent = this.isSilent();
    if (silent && !this.wasSilent) {
      this.flash = 1;
      this.swing = 0.5;
    }
    this.wasSilent = silent;
    const near = !silent && Math.hypot(hero.x - this.place.x, hero.y - this.place.y) < NEAR;
    const rest = silent ? 0 : near ? 0.2 : 0.06;
    this.swing += (rest - this.swing) * Math.min(1, dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 0.9);
    const { time, flash, place } = this;
    this.bell.setFrame(silent && flash < 0.4 ? 'off' : 'on').setRotation(Math.sin(time * 3.4) * this.swing);
    this.glow
      .setAlpha((silent ? 0 : near ? 0.42 : 0.28) + Math.sin(time * 2.6) * (silent ? 0 : 0.05) + flash * 0.6)
      .setScale(3.2 + flash * 5);
    this.motes.render(time, silent ? flash : 0.9);
    this.rings.clear();
    if (flash > 0) {
      for (const late of [0, 0.18, 0.36]) {
        const t = 1 - flash - late;
        if (t <= 0) continue;
        this.rings.lineStyle(3, JADE, Math.max(0, 0.9 - t * 1.2)).strokeCircle(place.x, place.y - 34, 14 + t * 190);
      }
    }
  }
}

/** O coração do santo, ainda batendo, na sala secreta. */
export class RelicView implements SacredView {
  private readonly heart: Image;
  private readonly glow: Image;
  private readonly motes: Motes;
  private time = 0;
  /** Segundos desde que foi pego; null = ainda está lá. */
  private gone: number | null;

  constructor(
    scene: Phaser.Scene,
    private readonly place: Place,
    private readonly isTaken: () => boolean,
  ) {
    this.glow = addGlow(scene, place.x, place.y - 52, 0xff5a3c, 3.4);
    addSacred(scene, place, 'pedestal');
    this.heart = scene.add
      .image(place.x, place.y - 52, TEXTURES.sacred, 'heart')
      .setOrigin(SACRED_FRAME.originX / SACRED_FRAME.width, (SACRED_FRAME.originY - 52) / SACRED_FRAME.height)
      .setDepth(DEPTH + 0.2);
    this.motes = new Motes(scene, { x: place.x, y: place.y - 30 }, 16, 60, 0xffb070);
    this.gone = isTaken() ? Infinity : null;
  }

  render(dt: number, hero: Place): void {
    this.time += dt;
    if (this.gone !== null) this.gone += dt;
    else if (this.isTaken()) this.gone = 0;
    // Duas batidas e uma pausa.
    const t = (this.time * 1.1) % 1;
    const beat = Math.exp(-(((t - 0.1) / 0.06) ** 2)) + Math.exp(-(((t - 0.3) / 0.07) ** 2)) * 0.7;
    const gone = this.gone ?? 0;
    const left = this.gone === null ? 1 : Math.max(0, 1 - gone / 0.7);
    // Ao ser pego, voa para o peito do Paulinho.
    const fly = (1 - left) ** 2;
    this.heart
      .setVisible(left > 0)
      .setPosition(
        Phaser.Math.Linear(this.place.x, hero.x, fly),
        Phaser.Math.Linear(this.place.y - 52, hero.y - 32, fly) - Math.sin(fly * Math.PI) * 26,
      )
      .setScale((1 + beat * 0.16) * (1 - fly * 0.6));
    const flash = this.gone === null ? 0 : Math.max(0, 1 - Math.abs(gone - 0.7) / 0.5);
    this.glow
      .setPosition(this.heart.x, this.heart.y)
      .setAlpha((0.3 + beat * 0.25) * left + flash * 0.9)
      .setScale(3.2 + beat * 0.7 + flash * 5);
    this.motes.render(this.time, left);
  }
}
