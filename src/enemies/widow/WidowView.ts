import Phaser from 'phaser';
import { HitFlash } from '../../core/components/HitFlash';
import { effectsConfig } from '../../data';
import { POUR, SCREAM_AT } from '../../effects/meltTimes';
import { smooth } from '../../world/cameraMath';
import { TEXTURES } from '../../world/placeholderTextures';
import type { EnemyView } from '../Enemy';
import { EnemyBars } from '../EnemyBars';
import { gifLoop, gifOnce } from '../sprites/gifSheet';
import type { Widow } from './Widow';
import {
  FX_ORIGIN,
  leanAt,
  WIDOW,
  WIDOW_ART,
  WIDOW_FX,
  MOVES_FRAME,
  WIDOW_MOVES,
  WIDOW_ORIGIN,
  widowFrame,
  type WidowFx,
} from './widowArt';
import { snap } from '../../core/pixelSnap';

const { scale: SCALE } = WIDOW_ART;
/** Por cima do cabelo: mais alto, ficaria atrás da barra do chefe. */
const BARS_HEIGHT = 172;
/** Ritmo do GIF do dono: um quadro a cada 250 ms. Lutando, ela respira mais rápido. */
const IDLE_FPS = 4;
const FIGHT_FPS = 9;
const WARNING_SPEED = 32;
/** Altura da boca no desenho, onde nascem o cabelo e o ácido. */
const MOUTH = 50;

/** Golpes que não estão nos GIFs novos: para onde o corpo se inclina, armando e batendo. */
const LEAN: Record<string, readonly [ready: number, strike: number]> = {
  claw: [-12, 16],
  lash: [-12, 12],
  leap: [12, -8],
  crawl: [-12, 16],
};

/** A morte do GIF, a 70 ms por quadro: quando a cabeça estoura, o coração sai e o corpo bate no chão. */
const DEATH_FPS = 1 / 0.07;
const DEATH = { head: 9, heart: 20, falls: 30, still: 41 } as const;
const FADE = 1;
/** Ritmo do mergulho e do grito do GIF, em quadros por segundo. */
const SWIM_FPS = 16;
const RISE_FPS = 20;
const SCREAM_FPS = 14;
/** Em que quadro cada espinho rasga a poça, e a que distância dela ele sai. */
const SPIKES = [0, 1, 3, 4, 6].map((frame, i) => ({ frame, x: (62 + i * 43) * SCALE }));
/** Quadro em que o jato bate no chão, e onde. */
const SPLASH = { frame: 10, x: 354 } as const;
/** Até onde o desenho mais largo chega: daí em diante não importa se há parede. */
const SIGHT = 430;

/** A Viúva do Enxofre: os GIFs do dono, sem nenhum pixel mudado, com os golpes por cima e por trás. */
export class WidowView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly fx: Phaser.GameObjects.Image;
  private readonly ember: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Image;
  /** Os golpes animados pelo dono, no lugar do desenho parado. */
  private readonly moving: Phaser.GameObjects.Image;
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private seenHits = 0;
  private time = 0;
  private breath = 0;
  private stateKey = '';
  private lean = 0;
  /** Folga até a parede de cada lado, medida no começo de cada animação: o ácido não aparece dentro da pedra. */
  private room = { ahead: SIGHT, behind: SIGHT };
  private shown = '';
  private beat = 0;
  private dying = 0;
  private nextSpurt = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly widow: Widow,
  ) {
    const glow = (tint: number, depth: number) =>
      scene.add.image(0, 0, TEXTURES.glow).setDepth(depth).setTint(tint).setBlendMode(Phaser.BlendModes.ADD);
    this.image = scene.add.image(widow.x, widow.y, WIDOW.body).setOrigin(WIDOW_ORIGIN.x, WIDOW_ORIGIN.y).setDepth(8);
    this.fx = scene.add.image(0, 0, WIDOW.fx).setOrigin(FX_ORIGIN.x, FX_ORIGIN.y).setVisible(false);
    this.ember = glow(0xff7a1e, 46).setVisible(false);
    // Sem uma luz própria ela sumiria no escuro da caverna.
    this.aura = glow(0xc8c0ff, 46).setScale(4.2, 3.4);
    const { width, height, feet } = MOVES_FRAME;
    this.moving = scene.add
      .image(widow.x, widow.y, WIDOW.moves)
      .setOrigin(feet.x / width, feet.y / height)
      .setDepth(8)
      .setVisible(false);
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
    if (widow.state === 'dying') {
      for (const image of [this.image, this.fx, this.ember, this.aura]) image.setVisible(false);
      this.moving.setVisible(true);
      this.bars.draw(x, y, widow, false, dt);
      this.die(dt, x, y);
      return;
    }

    const [target, pace] = this.posture();
    this.lean = smooth(this.lean, target, pace, dt);
    const hop = this.walking ? Math.round(Math.abs(Math.sin(this.time * 7)) * 3) : 0;
    this.image
      .setFrame(widowFrame(Math.floor(this.breath), this.lean))
      .setPosition(x + this.shiver(), y - hop)
      .setScale(widow.facing * SCALE, SCALE);
    const move = this.pickMove();
    this.image.setVisible(move === null);
    this.moving.setVisible(move !== null);
    if (move) this.show(move[0], move[1], x + this.shiver(), y);
    else this.shown = '';
    for (const image of [this.image, this.moving])
      if (this.flash.isOn) image.setTintFill(0xffffff);
      else image.clearTint();
    this.aura
      .setPosition(x + widow.facing * 20, y - 100)
      .setAlpha(0.2 + Math.sin(this.breath) * 0.03)
      .setVisible(!widow.isBuried);
    this.renderFx(x, y);
    this.warn(x, y);
    this.splash(x, y);
    this.bars.draw(x, y - BARS_HEIGHT, widow, !widow.isBuried && widow.state !== 'devour', dt);
  }

  destroy(): void {
    for (const image of [this.image, this.moving, this.fx, this.ember, this.aura]) image.destroy();
    this.bars.destroy();
  }

  private get walking(): boolean {
    const { widow } = this;
    return !widow.isAirborne && !widow.isBuried && Math.abs(widow.motor.velocityX) > 12;
  }

  /** Inclinação que ela procura, e em quanto tempo chega lá. */
  private posture(): [lean: number, time: number] {
    const { state, attackPhase, move, holdTime } = this.widow;
    if (state === 'devour') {
      if (holdTime === null) return [12, 0.1];
      if (holdTime >= SCREAM_AT) return [-12, 0.06];
      return holdTime >= POUR.from - 0.3 && holdTime < POUR.to ? [8 + Math.sin(holdTime * 13) * 3, 0.08] : [-4, 0.15];
    }
    if (state === 'stunned' || state === 'broken') return [6 + Math.sin(this.time * 5) * 6, 0.12];
    const [ready, strike] = LEAN[move.name] ?? [0, 0];
    if (attackPhase === 'windup') return [ready, 0.14];
    if (attackPhase === 'active') return [strike, 0.035];
    if (attackPhase === 'recovery') return [strike * 0.4, 0.16];
    return [this.walking ? 4 : 0, 0.18];
  }

  /** Golpes que o dono animou: nome da animação e quadro. null = o desenho parado, inclinado. */
  private pickMove(): [name: string, frame: string] | null {
    const { widow, time } = this;
    const { state, attackPhase, attackProgress, move } = widow;
    const once = (name: string, progress: number): [string, string] => [name, gifOnce(WIDOW_MOVES, name, progress)];
    const loop = (name: string, fps: number): [string, string] => [name, gifLoop(WIDOW_MOVES, name, time, fps)];
    if (widow.isRoaring) return loop('scream', SCREAM_FPS);
    if (state === 'burrow') {
      if (widow.isBuried) return loop('swim', SWIM_FPS);
      if (attackPhase === 'windup') return once('diveReady', attackProgress);
      // Ela sai da poça sem parar entre o golpe e a recuperação.
      const since = attackPhase === 'active' ? time : time + move.attack.active;
      const rise = (since * RISE_FPS) / WIDOW_MOVES.anims.dive!.length;
      return rise < 1 ? once('dive', rise) : loop('diveEnd', 9);
    }
    // A chuva e o grito levantam os braços do mesmo jeito.
    const name = move.name === 'rain' ? 'scream' : move.name;
    if (!attackPhase || !(name in WIDOW_MOVES.anims)) return null;
    if (attackPhase === 'windup') return once(`${name}Ready`, attackProgress);
    if (attackPhase === 'recovery') return once(`${name}End`, attackProgress);
    return name === 'scream' ? loop(name, SCREAM_FPS) : once(name, attackProgress);
  }

  /** Mostra um quadro dos GIFs, cortado onde a sala tem parede. */
  private show(name: string, frame: string, x: number, y: number): void {
    const { facing } = this.widow;
    // Nadando ela muda de lugar; nos outros golpes, fica onde começou.
    if (name !== this.shown || name === 'swim') {
      this.shown = name;
      this.room = { ahead: this.clearance(facing), behind: this.clearance(facing === 1 ? -1 : 1) };
    }
    const { feet, height } = MOVES_FRAME;
    const left = feet.x - this.room.behind / SCALE;
    this.moving
      .setFrame(frame)
      .setPosition(x, y)
      .setScale(facing * SCALE, SCALE)
      .setCrop(left, 0, (this.room.ahead + this.room.behind) / SCALE, height);
  }

  private clearance(side: 1 | -1): number {
    const { x, y, parts } = this.widow;
    let d = 0;
    while (d < SIGHT && !parts.solidAt(x + side * d, y - 8)) d += 4;
    return d;
  }

  /** Barulho, tremor e gotas de cada espinho que sai e do jato que bate no chão. */
  private splash(x: number, y: number): void {
    const { widow } = this;
    const { attackPhase, attackProgress, move, facing, parts } = widow;
    const count = WIDOW_MOVES.anims[move.name]?.length ?? 0;
    const beat = attackPhase === 'active' ? attackProgress * count : 0;
    const passed = (at: number) => this.beat <= at && beat > at;
    if (move.name === 'spikes') {
      for (const spike of SPIKES)
        if (passed(spike.frame) && spike.x < this.room.ahead)
          parts.bus.emit('enemy:geyser', { x: x + spike.x * facing, y, look: 'acid' });
    } else if (move.name === 'vomit' && passed(SPLASH.frame) && SPLASH.x < this.room.ahead)
      parts.bus.emit('projectile:burst', { x: x + SPLASH.x * facing, y: y - 6, look: 'acid' });
    this.beat = beat;
  }

  private shiver(): number {
    const { attackPhase, attackProgress } = this.widow;
    const force = this.widow.isRoaring ? 2 : attackPhase === 'windup' && attackProgress > 0.5 ? 1 : 0;
    return Math.round(Math.sin(this.breath * 9) * force);
  }

  /** O que sai dela em cada golpe. */
  private pickFx(): { name: WidowFx; frame: number; depth: number } | null {
    const { attackPhase, attackProgress, move } = this.widow;
    const once = (name: WidowFx) => Math.min(WIDOW_FX[name][1] - 1, Math.floor(attackProgress * WIDOW_FX[name][1]));
    if (attackPhase === 'recovery' && move.name === 'lash' && attackProgress < 0.3)
      return { name: 'lash', frame: 3, depth: 10.8 };
    if (attackPhase !== 'active') return null;
    if (move.name === 'claw') return { name: 'claw', frame: once('claw'), depth: 10.8 };
    if (move.name === 'lash') return { name: 'lash', frame: once('lash'), depth: 10.8 };
    if (move.name === 'scream') return { name: 'shriek', frame: once('shriek'), depth: 7.9 };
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

  /** A morte do dono: a cabeça estoura, o coração é arrancado e o corpo desaba no próprio sangue. */
  private die(dt: number, x: number, y: number): void {
    const { widow } = this;
    const { bus } = widow.parts;
    const before = this.dying * DEATH_FPS;
    if (this.dying === 0) bus.emit('enemy:roar', widow);
    this.dying += dt;
    const frame = this.dying * DEATH_FPS;
    const passed = (at: number) => before < at && frame >= at;
    const spurt = (distance: number, height: number, size: number) =>
      bus.emit('gore:rip', { x: x + distance * widow.facing, y: y - height, direction: widow.facing, size });
    if (passed(DEATH.head)) spurt(70, 160, 2);
    if (passed(DEATH.heart)) spurt(50, 120, 2.4);
    if (passed(DEATH.falls)) bus.emit('enemy:slam', { x, y });
    this.nextSpurt -= dt;
    if (dt > 0 && frame > DEATH.head && frame < DEATH.still && this.nextSpurt <= 0) {
      this.nextSpurt = 0.09;
      const side = Math.random() < 0.5 ? -1 : 1;
      const height = frame < DEATH.falls ? 110 : 30;
      bus.emit('gore:spray', { x: x + 30 * widow.facing, y: y - height, direction: side, count: 3, power: 0.9 });
    }
    this.show('death', `death-${Math.min(WIDOW_MOVES.anims.death!.length - 1, Math.floor(frame))}`, x, y);
    this.moving.setAlpha(Phaser.Math.Clamp((widow.config.dyingTime - this.dying) / FADE, 0, 1));
    if (this.dying < 0.5 && Math.floor(this.dying * 20) % 3 === 0) this.moving.setTintFill(0xffffff);
    else this.moving.clearTint();
  }
}
