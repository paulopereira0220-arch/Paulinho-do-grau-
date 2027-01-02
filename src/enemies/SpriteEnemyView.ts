import Phaser from 'phaser';
import { HitFlash } from '../core/components/HitFlash';
import { effectsConfig } from '../data';
import { GrabbedBody } from '../effects/GrabbedBody';
import { SLASH_STEPS } from '../effects/effectArt';
import { enemyTexture, TEXTURES, victimTexture } from '../world/placeholderTextures';
import { ENEMY_ART, type EnemyArt, type EnemyArtId } from './sprites/enemyArt';
import { frameOf, pointIn } from './sprites/rig';
import { victimParts } from './sprites/victimParts';
import { UPRIGHT } from '../core/combat/grabScript';
import type { Enemy, EnemyParts, EnemyView } from './Enemy';
import { EnemyBars } from './EnemyBars';
import { snap } from '../core/pixelSnap';

export interface EnemySprite {
  art: EnemyArtId;
  /** Altura das barrinhas acima dos pés. */
  barsHeight: number;
  barsWidth?: number;
  /** Segundos que o corpo leva para sumir. */
  dyingTime: number;
  /** Escolhe o quadro pelo estado do inimigo e pelo tempo na animação atual. */
  pick: (time: number) => string;
}

/** Ritmo do tremor da brasa que avisa do golpe. */
const WARNING_SPEED = 32;
/** Golpes em arco. A estocada da lança e a investida não deixam rastro. */
const SWINGS = new Set(['punch', 'hammer', 'rake', 'spin']);
/** Meias-voltas por segundo de quem gira com a arma. */
const SPIN_RATE = 15;
/** Tiros que saem da boca ou do cajado. */
const SHOTS = new Set(['spit', 'volley', 'pyre']);

/** Desenho comum dos inimigos: quadro, clarão, brasa de aviso, rastro, barrinhas e queda. */
export class SpriteEnemyView implements EnemyView {
  protected readonly image: Phaser.GameObjects.Image;
  /** Brasa na arma durante a preparação: é o aviso do golpe. */
  private readonly glow: Phaser.GameObjects.Image;
  private readonly swing: Phaser.GameObjects.Image;
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private seenHits = 0;
  private time = 0;
  private stateKey = '';
  private dying = 0;
  /** O corpo em pedaços, a partir do agarrão. */
  private grabbed: GrabbedBody | null = null;
  /** Lado do desenho. Só difere do lado do inimigo enquanto ele gira. */
  private side: 1 | -1 = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly enemy: Enemy,
    private readonly sprite: EnemySprite,
    private readonly stage: Pick<EnemyParts, 'bus' | 'solidAt'>,
  ) {
    const { rig } = ENEMY_ART[sprite.art];
    const frame = frameOf(rig);
    this.image = scene.add
      .image(enemy.x, enemy.y, enemyTexture(sprite.art))
      .setOrigin(frame.originX / frame.width, frame.originY / frame.height)
      .setDepth(8);
    this.glow = scene.add
      .image(0, 0, TEXTURES.glow)
      .setDepth(46)
      .setTint(0xff7a1e)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.swing = scene.add.image(0, 0, TEXTURES.slash).setDepth(12).setVisible(false);
    this.bars = new EnemyBars(scene, sprite.barsWidth);
  }

  render(dt: number, alpha: number): void {
    const { enemy, sprite } = this;
    const key = `${enemy.state}-${enemy.attackPhase}`;
    this.time = key === this.stateKey ? this.time + dt : 0;
    this.stateKey = key;
    this.flash.update(dt);
    if (enemy.hitCount !== this.seenHits) {
      this.seenHits = enemy.hitCount;
      this.flash.trigger();
    }
    const x = Phaser.Math.Linear(enemy.previous.x, enemy.x, alpha);
    const y = Phaser.Math.Linear(enemy.previous.y, enemy.y, alpha);
    const frame = sprite.pick(this.time);
    const { scale } = ENEMY_ART[sprite.art];
    const turned =
      enemy.state === 'spin' && enemy.attackPhase === 'active' && Math.floor(this.time * SPIN_RATE) % 2 === 1;
    this.side = turned ? (enemy.facing === 1 ? -1 : 1) : enemy.facing;
    this.image
      .setFrame(frame)
      .setPosition(snap(x), snap(y))
      .setScale(this.side * scale, scale);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    this.warn(frame, x, y);
    this.drawSwing(x, y);
    const grabTime = enemy.grabTime ?? null;
    if (grabTime !== null) this.grabbed ??= this.breakApart();
    this.grabbed?.render(dt, { x, y, facing: enemy.facing }, grabTime);
    if (enemy.state === 'dying') this.die(dt);
    this.bars.draw(x, y - sprite.barsHeight, enemy, enemy.state !== 'dying' && grabTime === null, dt);
  }

  destroy(): void {
    this.grabbed?.destroy();
    this.image.destroy();
    this.glow.destroy();
    this.swing.destroy();
    this.bars.destroy();
  }

  private breakApart(): GrabbedBody {
    this.image.setVisible(false);
    const { bus, solidAt } = this.stage;
    const { art } = this.sprite;
    const { rig, scale } = ENEMY_ART[art];
    const hip = Math.min(rig.legs[0].top, rig.legs[1].top);
    const victim = {
      texture: victimTexture(art),
      parts: victimParts(art),
      hip: { x: rig.centerX, y: hip },
      legs: (rig.height - hip) * scale,
      scale,
      shape: UPRIGHT,
    };
    return new GrabbedBody(this.scene, victim, bus, solidAt);
  }

  /** A brasa cresce até a hora do golpe. */
  private warn(frame: string, x: number, y: number): void {
    const { enemy, glow } = this;
    const active = enemy.attackPhase === 'windup';
    glow.setVisible(active);
    if (!active) return;
    const { rig, poses, scale } = ENEMY_ART[this.sprite.art] as EnemyArt;
    const [name, index] = frame.split('-') as [string, string];
    const point = pointIn(rig, poses[name]![Number(index)]!, SHOTS.has(enemy.state) ? rig.mouth : rig.weapon);
    glow
      .setPosition(snap(x + point.x * scale * enemy.facing), snap(y + point.y * scale))
      .setScale(0.8 + Math.min(1, this.time * 2.5) * 0.5 + Math.sin(this.time * WARNING_SPEED) * 0.12);
  }

  /** Rastro cor de osso de quem bate com a arma. */
  private drawSwing(x: number, y: number): void {
    const { enemy, swing, side } = this;
    const shown = enemy.attackPhase === 'active' && SWINGS.has(enemy.state);
    swing.setVisible(shown);
    if (!shown) return;
    const { scale } = ENEMY_ART[this.sprite.art];
    const spinning = enemy.state === 'spin';
    const time = spinning ? this.time % (1 / SPIN_RATE) : this.time;
    const step = Math.min(SLASH_STEPS - 1, Math.floor(time * (spinning ? 60 : 40)));
    swing
      .setFrame(`${enemy.state === 'punch' || spinning ? 'attack1' : 'attack3'}-${step}`)
      .setPosition(snap(x + side * enemy.hurtbox.width * 1.3), snap(y - enemy.hurtbox.height * 0.55))
      .setScale(side * scale, scale)
      .setTintFill(0xe6dcc0);
  }

  /** Cai de costas e some. Os pedaços e a poça ficam por conta do sangue. */
  protected die(dt: number): void {
    this.dying = Math.min(1, this.dying + dt / this.sprite.dyingTime);
    this.grabbed?.setAlpha(Math.min(1, (1 - this.dying) * 2.5));
    const fall = Math.min(1, this.dying * 1.8);
    this.image
      .setRotation(-this.enemy.facing * fall * fall * (Math.PI / 2))
      .setAlpha(Math.min(1, (1 - this.dying) * 2.5));
  }
}
