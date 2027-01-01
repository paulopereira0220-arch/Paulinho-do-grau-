import type Phaser from 'phaser';
import { HitFlash } from '../../core/components/HitFlash';
import { effectsConfig } from '../../data';
import { TEXTURES } from '../../world/placeholderTextures';
import type { EnemyView } from '../Enemy';
import { EnemyBars } from '../EnemyBars';
import { DUMMY_FRAME, type DummyFrame } from './dummyArtist';
import type { TrainingDummy } from './TrainingDummy';

const WOBBLE_SPEED = 26;
const WOBBLE_FADE = 7;
/** Ritmo do pisca laranja que avisa do golpe. */
const WARNING_SPEED = 32;
/** Altura das barrinhas, acima da maça erguida. */
const BARS_HEIGHT = 80;

export class TrainingDummyView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private seenHits = 0;
  private wobble = 0;
  private time = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly dummy: TrainingDummy,
    private readonly armed: boolean,
  ) {
    this.image = scene.add
      .image(dummy.x, dummy.y, TEXTURES.dummy)
      .setOrigin(DUMMY_FRAME.originX / DUMMY_FRAME.width, DUMMY_FRAME.originY / DUMMY_FRAME.height)
      .setDepth(8);
    this.bars = new EnemyBars(scene);
  }

  render(dt: number): void {
    const { dummy } = this;
    this.time += dt;
    this.flash.update(dt);
    if (dummy.hitCount !== this.seenHits) {
      this.seenHits = dummy.hitCount;
      this.flash.trigger();
      this.wobble = 16 * dummy.lastHitDirection;
      this.time = 0;
    }
    this.wobble *= Math.exp(-WOBBLE_FADE * dt);
    this.image
      .setFrame(this.frameName())
      .setScale(dummy.facing, 1)
      .setAngle(Math.cos(this.time * WOBBLE_SPEED) * this.wobble);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else if (dummy.attackPhase === 'windup' && Math.sin(this.time * WARNING_SPEED) > 0) this.image.setTint(0xffa050);
    else this.image.clearTint();
    this.bars.draw(dummy.x, dummy.y - BARS_HEIGHT, dummy, dummy.state !== 'fallen', dt);
  }

  destroy(): void {
    this.image.destroy();
    this.bars.destroy();
  }

  private frameName(): DummyFrame {
    const { state, attackPhase } = this.dummy;
    if (state === 'fallen') return 'fallen';
    if (this.armed) return state === 'attack' ? `armed-${attackPhase ?? 'recovery'}` : `armed-${state}`;
    return state === 'attack' ? 'still-idle' : `still-${state}`;
  }
}
