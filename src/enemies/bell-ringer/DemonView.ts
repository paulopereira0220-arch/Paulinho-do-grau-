import Phaser from 'phaser';
import { HitFlash } from '../../core/components/HitFlash';
import { snap } from '../../core/pixelSnap';
import { effectsConfig } from '../../data';
import { BrokenBody } from '../../effects/BrokenBody';
import { ROAR_AT, TEARS as HERO_TEARS } from '../../effects/Devouring';
import { TEXTURES } from '../../world/placeholderTextures';
import type { EnemyView } from '../Enemy';
import { EnemyBars } from '../EnemyBars';
import { gifLoop, gifOnce } from '../sprites/gifSheet';
import type { BellRinger } from './BellRinger';
import { DEMON, DEMON_FRAME, DEMON_SCALE, DEMON_TEXTURE, demonIdle } from './demonArt';
import { demonParts, type DemonPart } from './demonParts';
import { PUNCH } from './states/ChargeState';
import { LANDED } from './states/LeapState';

const BARS_HEIGHT = 136;
const WARNING_SPEED = 32;
/** Quanto ele anda, em pixels da sala, a cada quadro da corrida do GIF: assim os pés não escorregam. */
const STRIDE = 9.4;
const WALK_FPS = 8;
/** Segundos para a boca abrir antes do rugido, e para fechar depois. */
const GAPE = 0.18;
/** Onde a brasa de aviso brilha em cada golpe, a partir dos pés. */
const FIST = { x: 20, y: -62 } as const;
const EMBERS: Record<string, { x: number; y: number }> = {
  hammer: FIST,
  rake: { x: 26, y: -52 },
  charge: FIST,
  geyser: { x: 22, y: -84 },
  leap: { x: 0, y: -14 },
  quake: { x: 0, y: -14 },
};

/** A morte, passo a passo: quando cada pedaço é arrancado e com que força (o lado é o de trás do demônio). */
const TEARS: readonly { at: number; part: DemonPart; vx: number; vy: number; size: number }[] = [
  { at: 0.7, part: 'armBack', vx: 150, vy: -260, size: 1 },
  { at: 1.15, part: 'armFront', vx: -170, vy: -290, size: 1 },
  { at: 1.7, part: 'headB', vx: -110, vy: -380, size: 1.4 },
  { at: 2.9, part: 'headA', vx: 70, vy: -460, size: 1.8 },
  { at: 3.45, part: 'chest', vx: 120, vy: -300, size: 3 },
  { at: 3.45, part: 'belly', vx: -60, vy: -130, size: 2.4 },
  { at: 3.45, part: 'legBack', vx: 150, vy: -170, size: 1 },
  { at: 3.45, part: 'legFront', vx: -160, vy: -190, size: 1 },
];
/** Cai de joelhos entre perder a segunda cabeça e a primeira. */
const KNEEL = { at: 2.05, time: 0.2, drop: 15 } as const;
const BURST = 3.45;
const FADE = 1;

/** O Demônio de Chifres: os GIFs do dono, sem nenhum pixel mudado. Morto, é despedaçado. */
export class DemonView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  /** Brasa no punho durante a preparação: é o aviso do golpe. */
  private readonly ember: Phaser.GameObjects.Image;
  private readonly bars: EnemyBars;
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private seenHits = 0;
  private time = 0;
  private stateKey = '';
  /** Quadros andados, conforme a distância. */
  private strides = 0;
  private body: BrokenBody<DemonPart> | null = null;
  private clock = 0;
  private nextSpurt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly demon: BellRinger,
  ) {
    const { width, height, feet } = DEMON_FRAME;
    this.image = scene.add
      .image(demon.x, demon.y, DEMON_TEXTURE, 'idle-0')
      .setOrigin(feet.x / width, feet.y / height)
      .setDepth(8);
    this.ember = scene.add
      .image(0, 0, TEXTURES.glow)
      .setDepth(46)
      .setTint(0xff7a1e)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.bars = new EnemyBars(scene, 84);
  }

  render(dt: number, alpha: number): void {
    const { demon } = this;
    // O pouso é uma animação só, do impacto até ele se levantar.
    const key = `${demon.state}-${demon.step}-${this.hasLanded ? '' : demon.attackPhase}`;
    this.time = key === this.stateKey ? this.time + dt : 0;
    this.stateKey = key;
    this.flash.update(dt);
    if (demon.hitCount !== this.seenHits) {
      this.seenHits = demon.hitCount;
      this.flash.trigger();
    }
    const x = Phaser.Math.Linear(demon.previous.x, demon.x, alpha);
    const y = Phaser.Math.Linear(demon.previous.y, demon.y, alpha);
    if (demon.state === 'dying') {
      this.image.setVisible(false);
      this.ember.setVisible(false);
      this.bars.draw(x, y, demon, false, dt);
      this.die(dt);
      return;
    }
    const speed = Math.abs(demon.motor.velocityX);
    this.strides += dt * (speed > 8 ? Math.max(WALK_FPS, speed / STRIDE) : 0);
    this.image
      .setFrame(this.pick(speed > 8))
      .setPosition(snap(x), snap(y))
      .setScale(demon.facing * DEMON_SCALE, DEMON_SCALE);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    this.warn(x, y);
    this.bars.draw(x, y - BARS_HEIGHT, demon, true, dt);
  }

  destroy(): void {
    this.body?.destroy();
    this.image.destroy();
    this.ember.destroy();
    this.bars.destroy();
  }

  private get hasLanded(): boolean {
    const { state, step } = this.demon;
    return (state === 'leap' || state === 'quake') && step === LANDED;
  }

  private pick(moving: boolean): string {
    const { demon, time } = this;
    const { state, step, config } = demon;
    const once = (name: string, progress: number) => gifOnce(DEMON, name, progress);
    const loop = (name: string, fps: number) => gifLoop(DEMON, name, time, fps);
    if (state === 'hammer') return this.blow('punch');
    // Um golpe de braços abertos, depois um soco reto.
    if (state === 'rake') return this.blow(step % 2 ? 'rake' : 'punch');
    if (state === 'geyser') return this.blow('geyser');
    if (state === 'charge') {
      if (step === PUNCH) return this.blow('punch');
      return demon.attackPhase === 'windup' ? loop('chargeReady', 14) : this.run('charge');
    }
    if (state === 'leap' || state === 'quake') {
      const { attack, flight } =
        state === 'leap'
          ? { attack: config.leap, flight: config.leapFlight.time }
          : { attack: config.quake, flight: config.quakeFlight };
      if (this.hasLanded) return once('leapEnd', time / (attack.active + attack.recovery));
      return demon.attackPhase === 'windup' ? once('leapReady', demon.attackProgress) : once('leap', time / flight);
    }
    if (state === 'roar') return this.roar(config.rage.roarTime);
    if (state === 'waking' && step > 0) return loop('roar', 16);
    if (state === 'devour') return this.hold();
    if (state === 'stunned') return loop('stunned', 7);
    if (state === 'broken') return loop('broken', 4);
    if (state === 'hurt') return 'hurt-0';
    return moving ? this.run('walk') : loop('idle', demon.isEnraged ? 14 : 9);
  }

  private blow(name: string): string {
    const { attackPhase, attackProgress } = this.demon;
    const suffix = attackPhase === 'windup' ? 'Ready' : attackPhase === 'active' ? '' : 'End';
    return gifOnce(DEMON, `${name}${suffix}`, attackProgress);
  }

  private run(name: string): string {
    return gifLoop(DEMON, name, this.strides, 1);
  }

  private roar(seconds: number): string {
    const { time } = this;
    if (time < GAPE) return `geyserReady-${6 + Math.floor((time / GAPE) * 3)}`;
    return time > seconds - GAPE
      ? gifOnce(DEMON, 'geyserEnd', 1 - (seconds - time) / GAPE)
      : gifLoop(DEMON, 'roar', time, 16);
  }

  /** Corre até o Paulinho, segura e dá um tranco a cada pedaço arrancado. */
  private hold(): string {
    const { holdTime } = this.demon;
    if (holdTime === null) return this.run('charge');
    if (holdTime >= ROAR_AT) return gifLoop(DEMON, 'roar', this.time, 16);
    const pulls = HERO_TEARS.some(({ at }) => holdTime >= at && holdTime < at + 0.2);
    return pulls ? 'tear-0' : 'hold-0';
  }

  /** A brasa cresce até a hora do golpe. */
  private warn(x: number, y: number): void {
    const { demon, ember } = this;
    const point = demon.attackPhase === 'windup' ? EMBERS[demon.state] : undefined;
    ember.setVisible(point !== undefined);
    if (!point) return;
    ember
      .setPosition(snap(x + point.x * demon.facing), snap(y + point.y))
      .setScale(0.9 + demon.attackProgress * 0.7 + Math.sin(this.time * WARNING_SPEED) * 0.12);
  }

  private die(dt: number): void {
    const { demon } = this;
    const { bus, solidAt } = demon.parts;
    if (!this.body) {
      this.body = new BrokenBody<DemonPart>(
        this.scene,
        TEXTURES.demonParts,
        demonParts(),
        demonIdle().feet,
        DEMON_SCALE,
        8,
        bus,
        solidAt,
      );
      bus.emit('enemy:roar', { x: demon.x, y: demon.y });
    }
    const before = this.clock;
    this.clock += dt;
    const { body, clock } = this;
    const fall = Math.min(1, Math.max(0, (clock - KNEEL.at) / KNEEL.time));
    // Treme cada vez mais até explodir.
    const shiver = clock < BURST ? Math.round(Math.sin(clock * 70) * (1 + clock * 0.7)) : 0;
    body.moveTo({
      x: demon.x + shiver,
      y: demon.y + fall * fall * KNEEL.drop,
      facing: demon.facing,
      rotation: Math.sin(clock * 9) * 0.05 * demon.facing,
    });
    if (before < KNEEL.at + KNEEL.time && clock >= KNEEL.at + KNEEL.time) bus.emit('enemy:slam', demon);
    for (const { at, part, vx, vy, size } of TEARS)
      if (before < at && clock >= at) body.rip(part, -vx * demon.facing, vy, size);
    // Os cotocos esguicham enquanto ele ainda está de pé.
    this.nextSpurt -= dt;
    if (clock < BURST && dt > 0 && this.nextSpurt <= 0) {
      this.nextSpurt = 0.06;
      body.bleed('chest', 2, 0.9);
      for (const { at, part } of TEARS) if (clock > at) body.bleed(part, 2, 1.1);
    }
    body.tint(clock < 0.5 && Math.floor(clock * 20) % 3 === 0 ? 0xffffff : null);
    body.update(dt);
    body.setAlpha(Math.min(1, Math.max(0, (demon.config.dyingTime - clock) / FADE)));
  }
}
