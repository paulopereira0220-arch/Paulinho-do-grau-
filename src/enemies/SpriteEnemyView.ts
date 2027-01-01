import Phaser from 'phaser';
import { HitFlash } from '../core/components/HitFlash';
import { effectsConfig } from '../data';
import type { Enemy, EnemyView } from './Enemy';
import { EnemyBars } from './EnemyBars';

export interface EnemySprite {
  texture: string;
  frame: { width: number; height: number; originX: number; originY: number };
  /** Altura das barrinhas acima dos pés. */
  barsHeight: number;
  barsWidth?: number;
  /** Segundos que leva para se desfazer. */
  dyingTime: number;
  /** Escolhe o quadro pelo estado do inimigo e pelo tempo na animação atual. */
  pick: (time: number) => string;
}

/** Ritmo do pisca laranja que avisa do golpe. */
const WARNING_SPEED = 32;

/** Desenho comum dos inimigos que andam: quadro, clarão, aviso laranja, barrinhas e fim. */
export class SpriteEnemyView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private seenHits = 0;
  private time = 0;
  private stateKey = '';
  private dying = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly enemy: Enemy,
    private readonly sprite: EnemySprite,
  ) {
    const { frame, texture } = sprite;
    this.image = scene.add
      .image(enemy.x, enemy.y, texture)
      .setOrigin(frame.originX / frame.width, frame.originY / frame.height)
      .setDepth(8);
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
    this.image.setFrame(sprite.pick(this.time)).setPosition(Math.round(x), Math.round(y)).setScale(enemy.facing, 1);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else if (enemy.attackPhase === 'windup' && Math.sin(this.time * WARNING_SPEED) > 0) this.image.setTint(0xffb070);
    else this.image.clearTint();
    if (enemy.state === 'dying') this.crumble(dt);
    this.bars.draw(x, y - sprite.barsHeight, enemy, enemy.state !== 'dying', dt);
  }

  destroy(): void {
    this.image.destroy();
    this.bars.destroy();
  }

  /** Some de baixo para cima, como cinza levada pelo vento. */
  private crumble(dt: number): void {
    const { frame, dyingTime } = this.sprite;
    this.dying = Math.min(1, this.dying + dt / dyingTime);
    this.image
      .setCrop(0, 0, frame.width, frame.height * (1 - this.dying * 0.9))
      .setAlpha(1 - this.dying * 0.7)
      .setTint(0x6b6f78);
  }
}
