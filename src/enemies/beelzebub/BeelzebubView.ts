import Phaser from 'phaser';
import { HitFlash } from '../../core/components/HitFlash';
import { snap } from '../../core/pixelSnap';
import { effectsConfig } from '../../data';
import { FlyCloud } from '../../effects/FlyCloud';
import { smooth } from '../../world/cameraMath';
import { TEXTURES } from '../../world/placeholderTextures';
import type { EnemyView } from '../Enemy';
import { EnemyBars } from '../EnemyBars';
import type { Beelzebub } from './Beelzebub';
import { BeelzebubMan } from './BeelzebubMan';
import { BEELZEBUB, BEELZEBUB_ORIGIN, frameCount, frameKey, type Form } from './beelzebubArt';
import { RISE_TIME } from './states/MeetState';
import { STUCK } from './states/PlungeState';
import { drawCrescent, drawWave } from './waves';

const WARNING_SPEED = 32;
const CLOUD = 18;
/** Sombras de movimento que ficam para trás nos golpes rápidos. */
const GHOSTS = { count: 6, every: 0.035, life: 0.24 } as const;
/** Meio do corpo de cada forma, a partir dos pés: é em volta dele que ele se inclina no ar. */
const CENTER = { man: { x: 0, y: -66 }, fly: { x: -8, y: -106 } } as const;
const BARS_HEIGHT = { man: 138, fly: 166 } as const;
const CRESCENT_TIME = 0.2;

/** Anel que continua o do GIF para fora do quadro: raio e velocidade em que o desenho o deixou. */
interface Wave {
  age: number;
  life: number;
  from: number;
  speed: number;
  ground: number;
  groundSpeed: number;
}
const BURST_WAVE: Omit<Wave, 'age'> = { life: 0.62, from: 118, speed: 260, ground: 150, groundSpeed: 380 };
const ROAR_WAVE: Omit<Wave, 'age'> = { life: 0.5, from: 30, speed: 420, ground: 40, groundSpeed: 560 };

/** A morte do GIF: a cabeça estoura, ela despenca e sangra até parar. Números em quadros. */
const DEATH = { blast: 10, fallFrom: 14, fallTo: 23, bleedTo: 45, ground: 6 } as const;
const DEATH_FPS = 15;
/** Depois de parada, o corpo vira moscas e some. */
const DEATH_FADE = 1.1;

/** As duas formas do Belzebu: os GIFs do dono, sem nenhum pixel mudado, com os golpes por cima e por trás. */
export class BeelzebubView implements EnemyView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly ember: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Image;
  private readonly heat: Phaser.GameObjects.Image;
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly cloud: FlyCloud;
  private readonly bars: EnemyBars;
  private readonly ghosts: { image: Phaser.GameObjects.Image; left: number }[];
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private waves: Wave[] = [];
  private seenHits = 0;
  private time = 0;
  private breath = 0;
  private stateKey = '';
  private frame = '';
  private tilt = 0;
  private nextGhost = 0;
  private dying = 0;
  private nextSpurt = 0;
  private fallen: { from: number; floor: number } | null = null;
  /** Mostra a nuvem de moscas aos poucos. */
  private swarm = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly lord: Beelzebub,
    private readonly form: Form,
  ) {
    const sprite = (depth: number) =>
      scene.add
        .image(lord.x, lord.y, BEELZEBUB.sheet, frameKey(form, form === 'man' ? 'stand' : 'fly', 0))
        .setOrigin(BEELZEBUB_ORIGIN.x, BEELZEBUB_ORIGIN.y)
        .setDepth(depth);
    const glow = (tint: number, depth: number) =>
      scene.add.image(0, 0, TEXTURES.glow).setDepth(depth).setTint(tint).setBlendMode(Phaser.BlendModes.ADD);
    // Preto no escuro, ele sumiria sem uma luz por trás.
    this.aura = glow(0xb0584a, 5.5).setScale(...(form === 'man' ? ([4.2, 4.6] as const) : ([6.4, 5.4] as const)));
    this.ghosts = Array.from({ length: GHOSTS.count }, () => ({ image: sprite(7.8).setVisible(false), left: 0 }));
    this.image = sprite(8);
    this.ember = glow(0xff7a1e, 46).setVisible(false);
    this.heat = glow(0xff2030, 46).setVisible(false);
    this.fx = scene.add.graphics().setDepth(10.8);
    this.cloud = new FlyCloud(scene, CLOUD, [7.9, 8.6]);
    this.bars = new EnemyBars(scene, 84);
  }

  render(dt: number, alpha: number): void {
    const { lord } = this;
    const key = `${lord.state}-${lord.attackPhase}-${lord.step}`;
    const entered = key !== this.stateKey;
    this.time = entered ? 0 : this.time + dt;
    this.stateKey = key;
    this.breath += dt;
    this.flash.update(dt);
    if (lord.hitCount !== this.seenHits) {
      this.seenHits = lord.hitCount;
      this.flash.trigger();
    }
    const x = snap(Phaser.Math.Linear(lord.previous.x, lord.x, alpha));
    let y = snap(Phaser.Math.Linear(lord.previous.y, lord.y, alpha));
    this.fx.clear();
    if (entered && lord.state === 'roar') this.spread(ROAR_WAVE);
    if (lord.state === 'dying') y = this.die(dt, x, y);
    else this.frame = this.pick();
    this.place(dt, x, y);
    this.trail(dt);
    this.warn(x, y);
    this.strikes(x, y);
    this.ripple(dt, x, y);
    this.buzz(dt, x, y);
    const shown = lord.state !== 'dying' && lord.state !== 'devour' && lord.state !== 'change' && !lord.isAsleep;
    this.bars.draw(x, y - BARS_HEIGHT[this.form], lord, shown && !lord.isBuried, dt);
  }

  destroy(): void {
    for (const each of [this.image, this.ember, this.aura, this.heat, this.fx, this.cloud, this.bars]) each.destroy();
    for (const { image } of this.ghosts) image.destroy();
  }

  private place(dt: number, x: number, y: number): void {
    const { lord, image, form } = this;
    const { facing } = lord;
    this.tilt = smooth(this.tilt, this.lean(), 0.055, dt);
    const angle = this.tilt * facing;
    // No chão ele se inclina pelos pés; no ar, pelo meio do corpo.
    const pivot = form === 'man' ? { x: 0, y: 0 } : { x: CENTER.fly.x * facing, y: CENTER.fly.y };
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const bob = form === 'fly' && lord.motor.flying ? Math.sin(this.breath * 5.2) * 3.5 : 0;
    const shiver = this.shiver();
    image
      .setFrame(this.frame)
      .setPosition(
        snap(x + shiver + pivot.x - (pivot.x * cos - pivot.y * sin)),
        snap(y + bob + this.hop() + pivot.y - (pivot.x * sin + pivot.y * cos)),
      )
      .setScale(facing, 1)
      .setRotation(Math.abs(angle) < 0.01 ? 0 : angle)
      .setAlpha(this.solid())
      .setVisible(!lord.isBuried);
    if (this.flash.isOn) image.setTintFill(0xffffff);
    else image.clearTint();
    const middle = y + CENTER[form].y;
    this.aura.setPosition(x, middle).setAlpha((0.72 + Math.sin(this.breath * 2.4) * 0.08) * this.solid());
    this.aura.setVisible(!lord.isBuried);
    const heat = this.glowing();
    this.heat
      .setVisible(heat > 0)
      .setPosition(x, middle)
      .setScale(2.4 + heat * 3.4 + Math.sin(this.breath * 31) * 0.2)
      .setAlpha(Math.min(1, heat));
  }

  // ---------- quadros

  private loop(name: string, fps: number): string {
    const count = frameCount(this.form, name);
    return frameKey(this.form, name, Math.floor(this.breath * fps) % count);
  }

  private once(name: string, progress: number): string {
    const count = frameCount(this.form, name);
    return frameKey(this.form, name, Math.min(count - 1, Math.max(0, Math.floor(progress * count))));
  }

  /** Vai e volta entre os últimos quadros: o golpe fica aceso enquanto dura. */
  private hold(name: string, last: number, fps: number): string {
    const swing = Math.floor(this.time * fps) % (last * 2 - 2);
    const back = swing < last ? swing : last * 2 - 2 - swing;
    return frameKey(this.form, name, frameCount(this.form, name) - 1 - back);
  }

  private pick(): string {
    return this.form === 'man' ? this.pickMan() : this.pickFly();
  }

  private pickMan(): string {
    const { lord, time } = this;
    const { state, attackPhase, attackProgress: progress, move } = lord;
    if (state === 'dormant') return this.hold('kneel', 3, 3);
    if (state === 'waking') return time < RISE_TIME ? this.once('kneel', 1 - time / RISE_TIME) : this.loop('idle', 5);
    if (state === 'stunned' || state === 'broken') return this.hold('kneel', 3, 6);
    if (state === 'roar') return this.hold('ritual', 3, 12);
    if (state === 'change') {
      const { changed } = lord as BeelzebubMan;
      if (changed > 0) return frameKey('fly', 'transform', Math.floor(changed * (frameCount('fly', 'transform') - 1)));
      return this.hold('kneel', 3, 7);
    }
    if (state === 'devour') return lord.holdTime === null ? this.loop('walk', 20) : this.hold('swarm', 4, 11);
    // O chute emenda: a perna sobe, ele voa com ela esticada e a pancada é o último quadro.
    const blow = state === 'strike' && lord.step > 1 ? `${move.name}${lord.step}` : move.name;
    if (state === 'vanish') return this.once('fade', attackPhase === 'windup' ? progress : 1);
    if (attackPhase === 'windup') return this.once(`${blow}Ready`, progress);
    if (attackPhase === 'active') {
      if (state === 'rush') return this.once(lord.playerDistance < 90 ? 'kickHit' : 'kick', time * 6);
      if (move.name === 'ritual')
        return progress < 0.4 ? this.once('ritual', progress / 0.4) : this.hold('ritual', 3, 12);
      return this.once(blow, progress);
    }
    if (attackPhase === 'recovery') return this.once(`${move.name}End`, progress);
    const { velocityX } = lord.motor;
    return Math.abs(velocityX) > 12
      ? this.loop('walk', 4 + Math.abs(velocityX) / 7)
      : this.loop('idle', lord.isEnraged ? 13 : 9);
  }

  private pickFly(): string {
    const { lord } = this;
    const { state, attackPhase, attackProgress: progress, move } = lord;
    if (state === 'roar') return this.hold('burstReady', 5, 16);
    if (state === 'stunned' || state === 'broken') return this.loop('fly', 7);
    if (state === 'cast' && (move.name === 'spit' || move.name === 'burst')) {
      if (attackPhase === 'windup') return this.once(`${move.name}Ready`, progress);
      return this.once(attackPhase === 'active' ? move.name : `${move.name}End`, progress);
    }
    if (state === 'cast' && attackPhase === 'windup') return this.once('spitReady', progress);
    const fast = state === 'sweep' || state === 'plunge' || state === 'devour';
    return this.loop('fly', fast && lord.step !== STUCK ? 34 : 20);
  }

  // ---------- corpo

  /** Para onde o corpo se inclina: para trás armando, para a frente batendo. */
  private lean(): number {
    const { lord, form } = this;
    const { state, attackPhase, attackProgress: progress, move, motor, step, facing } = lord;
    if (state === 'dying') return 0;
    if (state === 'stunned' || state === 'broken') return 0.08 + Math.sin(this.breath * 5) * 0.05;
    if (state === 'roar') return -0.12 + Math.sin(this.breath * 40) * 0.02;
    if (form === 'man') {
      if (state === 'strike')
        return attackPhase === 'windup' ? -0.09 * progress : attackPhase === 'active' ? 0.34 : 0.1;
      if (state === 'rush') return attackPhase === 'windup' ? -0.16 * progress : attackPhase === 'active' ? 0.3 : 0.05;
      return Math.abs(motor.velocityX) > 12 && !attackPhase ? 0.05 : 0;
    }
    if (state === 'sweep') return step === 0 ? -0.14 : 0.24;
    if (state === 'plunge') return step === STUCK ? 0.16 + Math.sin(this.breath * 9) * 0.03 : step === 0 ? -0.08 : 0.18;
    if (move.name === 'rain' && attackPhase) return attackPhase === 'recovery' ? 0 : -0.2;
    if (move.name === 'brood' && attackPhase)
      return attackPhase === 'recovery' ? 0 : 0.16 + Math.sin(this.breath * 22) * 0.03;
    if (move.name === 'spit' && attackPhase === 'active') return 0.06 + Math.sin(this.breath * 34) * 0.03;
    return Phaser.Math.Clamp((motor.velocityX * facing) / 900, -0.14, 0.14);
  }

  private shiver(): number {
    const { state, attackPhase, attackProgress } = this.lord;
    const force =
      state === 'roar' || state === 'change'
        ? 2
        : state === 'dying'
          ? 0
          : attackPhase === 'windup' && attackProgress > 0.6
            ? 1
            : 0;
    return Math.round(Math.sin(this.breath * 75) * force);
  }

  /** O chute é um voo baixo. */
  private hop(): number {
    const { state, attackPhase, attackProgress } = this.lord;
    return state === 'rush' && attackPhase === 'active' ? -Math.sin(Math.min(1, attackProgress) * Math.PI) * 16 : 0;
  }

  /** Dissolve em moscas ao sumir, e no fim da morte. */
  private solid(): number {
    const { lord } = this;
    if (lord.state === 'dying') return Phaser.Math.Clamp((lord.config.dyingTime - this.dying) / DEATH_FADE, 0, 1);
    if (lord.state !== 'vanish' || lord.attackPhase !== 'windup') return 1;
    return 1 - lord.attackProgress ** 2;
  }

  /** Brilho vermelho do corpo inteiro: a transformação e o que vem antes da explosão. */
  private glowing(): number {
    const { lord } = this;
    const { state, move, attackPhase, attackProgress } = lord;
    if (lord instanceof BeelzebubMan && lord.isChanging) {
      const { changed } = lord;
      return changed < 0.62 ? 0.25 + changed * 1.2 : Math.max(0, 1.3 - (changed - 0.62) * 5);
    }
    if (state === 'roar') return 0.6;
    if (move.name !== 'burst' || !attackPhase) return 0;
    return attackPhase === 'windup' ? attackProgress * 0.8 : attackPhase === 'active' ? 1 - attackProgress : 0;
  }

  // ---------- efeitos

  /** A brasa cresce até a hora do golpe. */
  private warn(x: number, y: number): void {
    const { lord, ember } = this;
    const active = lord.attackPhase === 'windup' && !lord.isBuried && lord.state !== 'dying';
    ember.setVisible(active);
    if (!active) return;
    const { ember: point } = lord.move;
    ember
      .setPosition(x + point.x * lord.facing, y + point.y)
      .setScale(1.1 + lord.attackProgress * 1.1 + Math.sin(this.breath * WARNING_SPEED) * 0.15);
  }

  private trail(dt: number): void {
    const { lord, image } = this;
    const { state, attackPhase, step } = lord;
    const fast =
      (state === 'rush' && attackPhase === 'active') ||
      (state === 'strike' && attackPhase === 'active') ||
      (state === 'sweep' && step === 1) ||
      (state === 'plunge' && step === 1);
    this.nextGhost -= dt;
    for (const ghost of this.ghosts) {
      ghost.left -= dt;
      ghost.image.setVisible(ghost.left > 0).setAlpha((Math.max(0, ghost.left) / GHOSTS.life) * 0.5);
    }
    if (!fast || this.nextGhost > 0) return;
    this.nextGhost = GHOSTS.every;
    const ghost = this.ghosts.reduce((old, each) => (each.left < old.left ? each : old));
    ghost.left = GHOSTS.life;
    ghost.image
      .setFrame(image.frame.name)
      .setPosition(image.x, image.y)
      .setScale(image.scaleX, 1)
      .setRotation(image.rotation)
      .setTintFill(0xa8102a)
      .setVisible(true);
  }

  /** Os rasgos dos socos e do chute, que descem até o chão. */
  private strikes(x: number, y: number): void {
    const { lord, time } = this;
    const { state, attackPhase, facing } = lord;
    if (this.form !== 'man' || (state !== 'strike' && state !== 'rush') || attackPhase !== 'active') return;
    const span = state === 'rush' ? 0.16 : CRESCENT_TIME;
    const progress = state === 'rush' ? (time % span) / span : time / span;
    if (progress < 1) drawCrescent(this.fx, { x: x + facing * 22, y: y - 54, facing, reach: 62, progress });
  }

  private spread(wave: Omit<Wave, 'age'>): void {
    this.waves.push({ ...wave, age: 0 });
  }

  private ripple(dt: number, x: number, y: number): void {
    const { lord, form } = this;
    // Nos GIFs, o anel sai do quadro nestes momentos; daqui em diante ele segue pela sala.
    if (this.reached('fly:burst-8')) this.spread(BURST_WAVE);
    if (this.reached('fly:transform-33')) {
      this.spread(BURST_WAVE);
      this.scene.cameras.main.flash(140, 255, 70, 50);
    }
    const center = form === 'fly' || lord.state === 'change' ? CENTER.fly : CENTER.man;
    this.waves = this.waves.filter((wave) => (wave.age += dt) < wave.life);
    for (const { age, life, from, speed, ground, groundSpeed } of this.waves) {
      const left = 1 - age / life;
      const reach = from + age * speed;
      const wave = { x, time: this.breath, alpha: Math.min(1, left * 1.6) };
      drawWave(this.fx, { ...wave, y: y + center.y, rx: reach, ry: reach, thick: 3 + 7 * left });
      const run = ground + age * groundSpeed;
      drawWave(this.fx, {
        ...wave,
        y: lord.floorBelow() + 2,
        rx: run,
        ry: Math.min(16, run * 0.1),
        thick: 3 + 5 * left,
      });
    }
  }

  private lastFrame = '';
  /** Este quadro acabou de aparecer? (ou foi pulado, em tela lenta) */
  private reached(key: string): boolean {
    const [name, index] = key.split('-') as [string, string];
    const [before, was] = this.lastFrame.split('-') as [string, string | undefined];
    const [now, is] = this.frame.split('-') as [string, string | undefined];
    return now === name && Number(is) >= Number(index) && (before !== name || Number(was) < Number(index));
  }

  /** As moscas em volta dele: poucas andando, uma nuvem quando ele some, muda de forma ou morre. */
  private buzz(dt: number, x: number, y: number): void {
    this.lastFrame = this.frame;
    const { lord, form } = this;
    const { state, attackPhase, move } = lord;
    let [amount, wide, tall] = form === 'man' ? [0.22, 52, 54] : [0.12, 110, 80];
    if (state === 'dormant') [amount, wide, tall] = [0.55, 64, 62];
    if (state === 'waking' || state === 'devour') [amount, wide, tall] = [0.7, 74, 70];
    if (state === 'vanish') [amount, wide, tall] = lord.isBuried ? [1, 30, 42] : [1, 40, 56];
    if (state === 'change') [amount, wide, tall] = [1, 92, 82];
    if (state === 'dying')
      [amount, wide, tall] = this.solid() < 1 ? [1, 150 * (1.4 - this.solid()), 110] : [0.1, 120, 70];
    if (move.name === 'brood' && attackPhase) [amount, wide, tall] = [0.8, 76, 60];
    this.swarm = smooth(this.swarm, amount, 0.12, dt);
    this.cloud.render(dt, { x, y: y + CENTER[form].y }, { x: wide, y: tall }, this.swarm);
    if (!(lord instanceof BeelzebubMan) || !lord.isChanging) return;
    // Enquanto a pele racha, o sangue espirra dele para todo lado.
    this.nextSpurt -= dt;
    if (dt <= 0 || this.nextSpurt > 0 || lord.changed > 0.85) return;
    this.nextSpurt = 0.11;
    this.spray(x, y - 40 - Math.random() * 70, 2 + Math.round(lord.changed * 5), 0.8 + lord.changed);
  }

  private spray(x: number, y: number, count: number, power: number): void {
    const direction = Math.random() < 0.5 ? -1 : 1;
    this.lord.parts.bus.emit('gore:spray', { x: x + (Math.random() - 0.5) * 50, y, direction, count, power });
  }

  /** O GIF da morte, com a queda do desenho e a da sala terminando juntas no chão. Devolve a altura dos pés. */
  private die(dt: number, x: number, y: number): number {
    const { lord } = this;
    const { bus } = lord.parts;
    this.fallen ??= { from: y, floor: lord.floorBelow() };
    const before = this.dying * DEATH_FPS;
    this.dying += dt;
    const now = this.dying * DEATH_FPS;
    const passed = (at: number) => before < at && now >= at;
    this.frame = this.once('death', now / frameCount('fly', 'death'));
    const { from, floor } = this.fallen;
    const fall = Phaser.Math.Clamp((now - DEATH.fallFrom) / (DEATH.fallTo - DEATH.fallFrom), 0, 1) ** 2;
    const feet = from + (floor - DEATH.ground - from) * fall;
    const head = { x: x + lord.facing * 50, y: feet - 130 };
    if (passed(DEATH.blast)) {
      bus.emit('gore:rip', { ...head, direction: lord.facing, size: 3 });
      bus.emit('enemy:roar', { x, y });
    }
    if (passed(DEATH.fallTo)) {
      bus.emit('enemy:slam', { x, y: floor, small: false });
      bus.emit('gore:rip', { x, y: floor - 20, direction: lord.facing, size: 2 });
    }
    this.nextSpurt -= dt;
    if (dt > 0 && this.nextSpurt <= 0 && now > DEATH.blast && now < DEATH.bleedTo) {
      this.nextSpurt = 0.09;
      this.spray(head.x - lord.facing * 30 * fall, head.y + 40 * fall, 4, 1.1);
    }
    return snap(feet);
  }
}
