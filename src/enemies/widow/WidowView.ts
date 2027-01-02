import Phaser from 'phaser';
import { HitFlash } from '../../core/components/HitFlash';
import { effectsConfig } from '../../data';
import { BrokenBody } from '../../effects/BrokenBody';
import { POUR, SCREAM_AT } from '../../effects/meltTimes';
import { smooth } from '../../world/cameraMath';
import { TEXTURES } from '../../world/placeholderTextures';
import type { EnemyView } from '../Enemy';
import { EnemyBars } from '../EnemyBars';
import type { Widow } from './Widow';
import {
  FX_ORIGIN,
  leanAt,
  WIDOW,
  WIDOW_ART,
  WIDOW_FX,
  WIDOW_ORIGIN,
  widowFrame,
  widowParts,
  type WidowFx,
  type WidowPart,
} from './widowArt';
import { snap } from '../../core/pixelSnap';

const { scale: SCALE, height: HEIGHT } = WIDOW_ART;
/** Por cima do cabelo: mais alto, ficaria atrás da barra do chefe. */
const BARS_HEIGHT = 172;
/** Ritmo do GIF do dono: um quadro a cada 250 ms. Lutando, ela respira mais rápido. */
const IDLE_FPS = 4;
const FIGHT_FPS = 9;
const WARNING_SPEED = 32;
/** Altura da boca no desenho, onde nascem o cabelo e o ácido. */
const MOUTH = 50;

/** Para onde o corpo se inclina em cada golpe: armando e batendo. */
const LEAN: Record<string, readonly [ready: number, strike: number]> = {
  claw: [-12, 16],
  lash: [-12, 12],
  vomit: [-8, 12],
  spit: [-12, 12],
  rain: [8, -12],
  roots: [-12, 16],
  leap: [12, -8],
  dive: [8, 0],
  scream: [12, -12],
  crawl: [-12, 16],
};

/** A morte, passo a passo: quando cada pedaço é arrancado. O lado é o de trás dela. */
const TEARS: readonly { at: number; part: WidowPart; vx: number; vy: number; size: number }[] = [
  { at: 0.7, part: 'hand', vx: -190, vy: -280, size: 0.8 },
  { at: 1.3, part: 'tail', vx: 170, vy: -240, size: 1.2 },
  { at: 1.9, part: 'armBack', vx: 110, vy: -330, size: 1.1 },
  { at: 2.9, part: 'hair', vx: -120, vy: -430, size: 2 },
  { at: 3.6, part: 'torso', vx: 90, vy: -320, size: 3 },
  { at: 3.9, part: 'wound', vx: -60, vy: -200, size: 2.4 },
];
/** O ninho derrete no próprio ácido. */
const DISSOLVE = { from: 4, to: 6.1 } as const;
const FADE = 1;

/** A Viúva do Enxofre: o GIF do dono, sem nenhum pixel mudado, com os golpes por cima e por trás. */
export class WidowView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly fx: Phaser.GameObjects.Image;
  private readonly ember: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Image;
  private readonly mounds: Phaser.GameObjects.Image[];
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private body: BrokenBody<WidowPart> | null = null;
  private puddles: Phaser.GameObjects.Image[] = [];
  private seenHits = 0;
  private time = 0;
  private breath = 0;
  private stateKey = '';
  private lean = 0;
  private sink = 0;
  private dying = 0;
  private nextSpurt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly widow: Widow,
  ) {
    const glow = (tint: number, depth: number) =>
      scene.add.image(0, 0, TEXTURES.glow).setDepth(depth).setTint(tint).setBlendMode(Phaser.BlendModes.ADD);
    this.image = scene.add.image(widow.x, widow.y, WIDOW.body).setOrigin(WIDOW_ORIGIN.x, WIDOW_ORIGIN.y).setDepth(8);
    this.fx = scene.add.image(0, 0, WIDOW.fx).setOrigin(FX_ORIGIN.x, FX_ORIGIN.y).setVisible(false);
    this.ember = glow(0xff7a1e, 46).setVisible(false);
    // Sem uma luz própria ela sumiria no escuro da caverna.
    this.aura = glow(0xc8c0ff, 46).setScale(4.2, 3.4);
    this.mounds = [-26, 0, 26].map(() =>
      scene.add.image(0, 0, TEXTURES.fiendShots, 'mound-0').setOrigin(0.5, 1).setDepth(9).setVisible(false),
    );
    this.bars = new EnemyBars(scene, 84);
  }

  render(dt: number, alpha: number): void {
    const { widow } = this;
    const key = `${widow.state}-${widow.attackPhase}-${widow.step}`;
    this.time = key === this.stateKey ? this.time + dt : 0;
    this.stateKey = key;
    this.breath += dt * (widow.attackPhase || widow.isEnraged ? FIGHT_FPS : IDLE_FPS);
    this.flash.update(dt);
    if (widow.hitCount !== this.seenHits) {
      this.seenHits = widow.hitCount;
      this.flash.trigger();
    }
    const x = snap(Phaser.Math.Linear(widow.previous.x, widow.x, alpha));
    const y = snap(Phaser.Math.Linear(widow.previous.y, widow.y, alpha));
    if (widow.state === 'dying') return this.die(dt, x, y);

    const [target, pace] = this.posture();
    this.lean = smooth(this.lean, target, pace, dt);
    this.sink = this.depth();
    const shown = Math.round(HEIGHT * (1 - this.sink));
    const hop = this.walking ? Math.round(Math.abs(Math.sin(this.time * 7)) * 3) : 0;
    this.image
      .setFrame(widowFrame(Math.floor(this.breath), this.lean))
      .setPosition(x + this.shiver(), y - hop + Math.round(this.sink * HEIGHT * SCALE))
      .setScale(widow.facing * SCALE, SCALE)
      .setCrop(0, 0, this.image.width, shown)
      .setVisible(!widow.isBuried && shown > 0);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    this.aura
      .setPosition(x + widow.facing * 20, y - 100)
      .setAlpha(0.2 + Math.sin(this.breath) * 0.03)
      .setVisible(!widow.isBuried);
    this.renderFx(x, y);
    this.warn(x, y);
    this.mounds.forEach((mound, i) =>
      mound
        .setVisible(widow.isBuried)
        .setFrame(`mound-${(Math.floor(this.time * 16) + i) % 3}`)
        .setPosition(x + (i - 1) * 26, y + 2),
    );
    this.bars.draw(x, y - BARS_HEIGHT, widow, !widow.isBuried && widow.state !== 'devour', dt);
  }

  destroy(): void {
    this.body?.destroy();
    for (const image of [this.image, this.fx, this.ember, this.aura, ...this.mounds, ...this.puddles]) image.destroy();
    this.bars.destroy();
  }

  private get walking(): boolean {
    const { widow } = this;
    return !widow.isAirborne && !widow.isBuried && Math.abs(widow.motor.velocityX) > 12;
  }

  /** Inclinação que ela procura, e em quanto tempo chega lá. */
  private posture(): [lean: number, time: number] {
    const { state, attackPhase, move, holdTime } = this.widow;
    if (state === 'roar') return [Math.sin(this.time * 9) > 0 ? -12 : -8, 0.05];
    if (state === 'devour') {
      if (holdTime === null) return [12, 0.1];
      if (holdTime >= SCREAM_AT) return [-12, 0.06];
      return holdTime >= POUR.from - 0.3 && holdTime < POUR.to ? [8 + Math.sin(holdTime * 13) * 3, 0.08] : [-4, 0.15];
    }
    if (state === 'stunned' || state === 'broken') return [6 + Math.sin(this.time * 5) * 6, 0.12];
    const [ready, strike] = LEAN[move.name]!;
    if (attackPhase === 'windup') return [ready, 0.14];
    if (attackPhase === 'active') return [strike, 0.035];
    if (attackPhase === 'recovery') return [strike * 0.4, 0.16];
    return [this.walking ? 4 : 0, 0.18];
  }

  /** Quanto dela já entrou na terra, de 0 a 1. */
  private depth(): number {
    const { state, attackPhase, attackProgress, isBuried } = this.widow;
    if (state !== 'burrow') return 0;
    if (isBuried) return 1;
    if (attackPhase === 'windup') return attackProgress ** 2;
    return attackPhase === 'active' ? Math.max(0, 1 - attackProgress * 3) : 0;
  }

  private shiver(): number {
    const { state, attackPhase, attackProgress } = this.widow;
    const force = state === 'roar' ? 2 : attackPhase === 'windup' && attackProgress > 0.5 ? 1 : 0;
    return Math.round(Math.sin(this.breath * 9) * force);
  }

  /** O que sai dela em cada golpe. */
  private pickFx(): { name: WidowFx; frame: number; depth: number } | null {
    const { state, attackPhase, attackProgress, move } = this.widow;
    const loop = (name: WidowFx, fps: number) => Math.floor(this.time * fps) % WIDOW_FX[name][1];
    const once = (name: WidowFx) => Math.min(WIDOW_FX[name][1] - 1, Math.floor(attackProgress * WIDOW_FX[name][1]));
    if (state === 'roar') return { name: 'shriek', frame: loop('shriek', 9), depth: 7.9 };
    if (attackPhase === 'recovery' && move.name === 'lash' && attackProgress < 0.3)
      return { name: 'lash', frame: 3, depth: 10.8 };
    if (attackPhase !== 'active') return null;
    if (move.name === 'claw') return { name: 'claw', frame: once('claw'), depth: 10.8 };
    if (move.name === 'lash') return { name: 'lash', frame: once('lash'), depth: 10.8 };
    if (move.name === 'vomit') return { name: 'vomit', frame: loop('vomit', 14), depth: 7.9 };
    if (move.name === 'scream') return { name: 'shriek', frame: once('shriek'), depth: 10.8 };
    return null;
  }

  private renderFx(x: number, y: number): void {
    const { fx, widow } = this;
    const pick = this.pickFx();
    fx.setVisible(pick !== null);
    if (!pick) return;
    // O efeito acompanha a boca quando o corpo se inclina.
    const shift = pick.name === 'shriek' ? 0 : leanAt(this.lean, MOUTH) * SCALE;
    fx.setFrame(`${pick.name}-${pick.frame}`)
      .setDepth(pick.depth)
      .setPosition(x + Math.round(shift * widow.facing), y)
      .setScale(widow.facing * SCALE, SCALE);
  }

  /** A brasa cresce até a hora do golpe. Debaixo da terra, quem avisa é o chão. */
  private warn(x: number, y: number): void {
    const { widow, ember } = this;
    const active = widow.attackPhase === 'windup' || widow.isBuried;
    ember.setVisible(active);
    if (!active) return;
    const point = widow.isBuried ? { x: 0, y: -4 } : widow.move.ember;
    const power = widow.attackPhase === 'windup' ? widow.attackProgress : 0.8;
    ember
      .setPosition(x + point.x * widow.facing, y + point.y)
      .setScale(1.1 + power * 1.1 + Math.sin(this.time * WARNING_SPEED) * 0.15);
  }

  /** Perde a mão, a cauda de ouro, o braço e a cabeça; o tronco explode, e o ninho derrete no próprio ácido. */
  private die(dt: number, x: number, y: number): void {
    const { widow } = this;
    const { bus, solidAt } = widow.parts;
    const { facing } = widow;
    if (!this.body) {
      const pieces = widowParts().filter(({ name }) => name !== 'nest');
      const feet = { x: WIDOW_ART.centerX, y: HEIGHT };
      this.body = new BrokenBody<WidowPart>(this.scene, WIDOW.parts, pieces, feet, SCALE, 8.1, bus, solidAt);
      this.image.setTexture(WIDOW.parts, 'nest').setOrigin(feet.x / WIDOW_ART.width, 1);
      for (const image of [this.fx, this.ember, this.aura, ...this.mounds]) image.setVisible(false);
      this.bars.draw(x, y, widow, false, dt);
      this.puddles = [-62, 0, 58].map((dx) =>
        this.scene.add
          .image(x + dx, y + 1, WIDOW.acid, 'puddle-0')
          .setOrigin(0.5, 0.86)
          .setDepth(8.3),
      );
      bus.emit('enemy:roar', widow);
    }
    const before = this.dying;
    this.dying += dt;
    const { dying: clock, body } = this;
    const gone = Phaser.Math.Clamp((clock - DISSOLVE.from) / (DISSOLVE.to - DISSOLVE.from), 0, 1);
    const shiver = clock < DISSOLVE.from ? Math.round(Math.sin(clock * 70) * (1 + clock * 0.6)) : 0;
    const shown = Math.round(HEIGHT * (1 - gone));
    const white = clock < 0.5 && Math.floor(clock * 20) % 3 === 0;
    this.image
      .setPosition(x + shiver, y + Math.round(gone * HEIGHT * SCALE))
      .setScale(facing * SCALE * (1 + gone * 0.12), SCALE)
      .setCrop(0, 0, WIDOW_ART.width, shown)
      .setVisible(shown > 0);
    if (white) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    body.tint(white ? 0xffffff : null);
    body.moveTo({ x: x + shiver, y, facing, rotation: Math.sin(clock * 9) * 0.03 * facing });
    for (const { at, part, vx, vy, size } of TEARS)
      if (before < at && clock >= at) body.rip(part, -vx * facing, vy, size);
    this.spurt(dt, x, y, gone);
    const fade = Phaser.Math.Clamp((widow.config.dyingTime - clock) / FADE, 0, 1);
    this.puddles.forEach((puddle, i) =>
      puddle
        .setFrame(`puddle-${(Math.floor(clock * 7) + i) % 4}`)
        .setScale(Math.min(1, gone * 2.5) * 1.2, 0.4 + Math.min(1, gone * 2) * 0.8)
        .setAlpha(gone > 0 ? fade : 0),
    );
    body.update(dt);
    body.setAlpha(fade);
  }

  /** Os cotocos esguicham; depois o ácido borbulha e leva o resto. */
  private spurt(dt: number, x: number, y: number, gone: number): void {
    this.nextSpurt -= dt;
    if (dt <= 0 || this.nextSpurt > 0 || gone >= 1) return;
    this.nextSpurt = 0.06;
    const { bus } = this.widow.parts;
    if (gone === 0) {
      this.body!.bleed('torso', 2, 1);
      for (const { at, part } of TEARS) if (this.dying > at) this.body!.bleed(part, 2, 1.2);
      return;
    }
    const top = y - HEIGHT * SCALE * 0.5 * (1 - gone);
    const spot = x + (Math.random() - 0.5) * 170 * (1 - gone * 0.4);
    bus.emit('projectile:burst', { x: spot, y: top + Math.random() * (y - top), look: 'acid' });
    bus.emit('gore:spray', { x: spot, y: top, direction: Math.random() < 0.5 ? -1 : 1, count: 3, power: 0.9 });
  }
}
