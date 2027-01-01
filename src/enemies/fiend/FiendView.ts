import Phaser from 'phaser';
import { HitFlash } from '../../core/components/HitFlash';
import { effectsConfig, type FiendKind } from '../../data';
import { BrokenBody } from '../../effects/BrokenBody';
import { GrabbedBody } from '../../effects/GrabbedBody';
import { TEXTURES, victimTexture } from '../../world/placeholderTextures';
import type { EnemyParts, EnemyView } from '../Enemy';
import { EnemyBars } from '../EnemyBars';
import type { VictimPart } from '../sprites/victimParts';
import { FIEND_ART, fiendFrame, fiendFrames, fiendParts, fiendTexture } from './fiendArt';
import type { Fiend } from './Fiend';

const WARNING_SPEED = 32;
/** Para onde cada pedaço voa na morte, para longe de quem bateu. */
const SCATTER: readonly { part: VictimPart; vx: number; vy: number; size: number }[] = [
  { part: 'head', vx: 90, vy: -300, size: 1.3 },
  { part: 'held', vx: 150, vy: -230, size: 0.6 },
  { part: 'legFront', vx: 60, vy: -170, size: 0.8 },
  { part: 'legBack', vx: -50, vy: -150, size: 0.8 },
  { part: 'torso', vx: 25, vy: -130, size: 1.4 },
];

/** Desenho dos monstros do Vale: quadros prontos, brasa de aviso, barrinhas e o corpo em pedaços. */
export class FiendView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  /** Terra que se mexe por cima de quem cava. */
  private readonly mound: Phaser.GameObjects.Image | null = null;
  private shell: Phaser.GameObjects.Image | null = null;
  private grabbed: GrabbedBody | null = null;
  private wreck: BrokenBody<VictimPart> | null = null;
  private seenHits = 0;
  private time = 0;
  private stateKey = '';
  private dying = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fiend: Fiend,
    private readonly kind: FiendKind,
    private readonly stage: Pick<EnemyParts, 'bus' | 'solidAt'>,
  ) {
    const { atlas } = FIEND_ART[kind];
    const origin = [atlas.originX / atlas.width, atlas.originY / atlas.height] as const;
    this.image = scene.add
      .image(fiend.x, fiend.y, fiendTexture(kind))
      .setOrigin(...origin)
      .setDepth(8);
    this.glow = scene.add
      .image(0, 0, TEXTURES.glow)
      .setDepth(46)
      .setTint(0xff7a1e)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    if (fiend.config.moves.some((move) => move.kind === 'burrow'))
      this.mound = scene.add.image(0, 0, TEXTURES.fiendShots, 'mound-0').setOrigin(0.5, 1).setDepth(9);
    this.bars = new EnemyBars(scene, 40);
  }

  render(dt: number, alpha: number): void {
    const { fiend } = this;
    const key = `${fiend.state}-${fiend.attackPhase}-${fiend.step}`;
    this.time = key === this.stateKey ? this.time + dt : 0;
    this.stateKey = key;
    this.flash.update(dt);
    if (fiend.hitCount !== this.seenHits) {
      this.seenHits = fiend.hitCount;
      this.flash.trigger();
    }
    const x = Math.round(Phaser.Math.Linear(fiend.previous.x, fiend.x, alpha));
    const y = Math.round(Phaser.Math.Linear(fiend.previous.y, fiend.y, alpha));
    const shake = fiend.state === 'waking' ? Math.round(Math.sin(this.time * 70) * (1 + this.time * 2)) : 0;
    this.image
      .setFrame(this.pick())
      .setPosition(x + shake, y)
      .setScale(fiend.facing, 1)
      .setVisible(!fiend.isBuried && !this.grabbed && !this.wreck);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    if (fiend.shell && !this.shell) this.openShell(fiend.shell);
    this.warn(x, y);
    this.mound
      ?.setVisible(fiend.isBuried)
      .setFrame(`mound-${Math.floor(this.time * 16) % 3}`)
      .setPosition(x, y + 2);
    const grabTime = fiend.grabTime;
    if (grabTime !== null) this.grabbed ??= this.breakApart();
    this.grabbed?.render(dt, { x, y, facing: fiend.facing }, grabTime);
    if (fiend.state === 'dying') this.die(dt, x, y);
    const shown = fiend.state !== 'dying' && grabTime === null && !fiend.isBuried && !fiend.isAsleep;
    this.bars.draw(x, y - FIEND_ART[this.kind].barsHeight, fiend, shown, dt);
  }

  /** O ferro aberto fica na sala: quem o apaga é a própria troca de sala. */
  destroy(): void {
    this.grabbed?.destroy();
    this.wreck?.destroy();
    this.image.destroy();
    this.glow.destroy();
    this.mound?.destroy();
    this.bars.destroy();
  }

  private pick(): string {
    const { fiend, kind, time } = this;
    const { state, attackPhase, attackProgress, move } = fiend;
    const loop = (name: string, fps: number) => fiendFrame(kind, name, (time * fps) / fiendFrames(kind, name));
    const once = (name: string, progress: number) => fiendFrame(kind, name, Math.min(0.999, progress));
    if (state === 'dormant' || state === 'waking') return 'shut-0';
    if (state === 'hurt' || state === 'dying' || state === 'grabbed') return 'hurt-0';
    if (state === 'stunned') return loop('stunned', 7);
    if (state === 'broken') return loop('broken', 6);
    if (attackPhase === 'windup') return once(`${move.name}Ready`, attackProgress * 1.25);
    if (attackPhase === 'recovery') return once(`${move.name}End`, attackProgress);
    if (attackPhase === 'active') {
      if (state === 'rush') return loop(move.name, 14);
      if (state === 'pounce') return once(move.name, time / move.time);
      return once(move.name, attackProgress);
    }
    return Math.abs(fiend.motor.velocityX) > 8 ? loop('walk', 6 + fiend.config.walkSpeed / 9) : loop('idle', 7);
  }

  /** A brasa cresce até a hora do golpe. Debaixo da terra, quem avisa é o chão. */
  private warn(x: number, y: number): void {
    const { fiend, glow } = this;
    const active = fiend.attackPhase === 'windup' || fiend.isBuried;
    glow.setVisible(active);
    if (!active) return;
    const { ember } = fiend.move;
    const point = fiend.isBuried ? { x: 0, y: -4 } : ember;
    const power = fiend.attackPhase === 'windup' ? fiend.attackProgress : 0.6;
    glow
      .setPosition(x + point.x * fiend.facing, y + point.y)
      .setScale(0.9 + power * 0.7 + Math.sin(this.time * WARNING_SPEED) * 0.12);
  }

  private openShell({ x, y }: { x: number; y: number }): void {
    const { atlas } = FIEND_ART[this.kind];
    this.shell = this.scene.add
      .image(Math.round(x), Math.round(y), fiendTexture(this.kind), 'open-0')
      .setOrigin(atlas.originX / atlas.width, atlas.originY / atlas.height)
      .setDepth(5);
  }

  private breakApart(): GrabbedBody {
    const { atlas, hip } = FIEND_ART[this.kind];
    const victim = {
      texture: victimTexture(this.kind),
      parts: fiendParts(this.kind),
      hip,
      legs: atlas.originY - hip.y,
      scale: 1,
      shape: this.fiend.grabShape,
    };
    return new GrabbedBody(this.scene, victim, this.stage.bus, this.stage.solidAt);
  }

  /** Explode em pedaços. No agarrão, o corpo já está despedaçado e só some. */
  private die(dt: number, x: number, y: number): void {
    const { fiend, kind, stage } = this;
    this.dying = Math.min(1, this.dying + dt / fiend.config.dyingTime);
    const alpha = Math.min(1, (1 - this.dying) * 3);
    this.grabbed?.setAlpha(alpha);
    if (this.grabbed) return;
    if (!this.wreck) {
      const { atlas } = FIEND_ART[kind];
      const feet = { x: atlas.originX, y: atlas.originY };
      this.image.setVisible(false);
      this.wreck = new BrokenBody<VictimPart>(
        this.scene,
        victimTexture(kind),
        fiendParts(kind),
        feet,
        1,
        8.5,
        stage.bus,
        stage.solidAt,
      );
      this.wreck.moveTo({ x, y, facing: fiend.facing });
      const away = fiend.lastHitDirection;
      for (const { part, vx, vy, size } of SCATTER)
        this.wreck.rip(part, away * vx * (0.8 + Math.random() * 0.5), vy * (0.8 + Math.random() * 0.4), size);
    }
    this.wreck.update(dt);
    this.wreck.setAlpha(alpha);
  }
}
