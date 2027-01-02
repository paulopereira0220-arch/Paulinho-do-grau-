import Phaser from 'phaser';
import type { SwordId } from '../data';
import type { Enemy } from '../enemies/Enemy';
import type { EventBus } from '../services/EventBus';
import type { Strike } from '../weapons/Specials';
import { SHOP_TEXTURES } from '../weapons/swordArt';
import { swordById } from '../weapons/swords';
import { TEXTURES } from '../world/placeholderTextures';
import { snap } from '../core/pixelSnap';

type Image = Phaser.GameObjects.Image;
type Place = { x: number; y: number };
/** Desenho de um pedaço do golpe: recebe a idade dele e o lugar já suavizado. */
type Piece = { draw: (age: number, at: Place) => void; images: Image[] };

const DEPTH = { behind: 7.5, actors: 9.2, front: 12 } as const;
const AFFLICTION_TINTS = { burn: 0xff8a1e, poison: 0xd040b0, chill: 0x9ae6ff } as const;
const clamp = (value: number) => Phaser.Math.Clamp(value, 0, 1);
/** Sobe passando um pouco do ponto e volta, como algo que irrompe. */
const spring = (t: number) => 1 - Math.cos(clamp(t) * Math.PI * 1.5) * (1 - clamp(t)) ** 2;
const color = (hex: string) => parseInt(hex.slice(1), 16);

interface OneShot {
  image: Image;
  name: string;
  frames: number;
  fps: number;
  time: number;
}

/** Desenho dos golpes especiais e dos poderes das espadas. Cada espada tem a sua cena; nenhuma regra mora aqui. */
export class SpecialsView {
  private readonly pieces = new Map<Strike, Piece>();
  private readonly shots: OneShot[];
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly graphics: Phaser.GameObjects.Graphics;
  /** O que fica atrás dos personagens. */
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly cancel: (() => void)[];
  private nextShot = 0;
  private charge: { id: SwordId; time: number; seconds: number } | null = null;
  private glow: { life: number; x: number; y: number; tint: number } | null = null;
  private readonly halo: Image;
  private nextAche = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: EventBus,
    private readonly strikes: () => readonly Strike[],
  ) {
    this.graphics = scene.add.graphics().setDepth(DEPTH.front);
    this.back = scene.add.graphics().setDepth(DEPTH.behind);
    this.halo = scene.add
      .image(0, 0, TEXTURES.glow)
      .setDepth(DEPTH.front)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.sparks = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        speed: { min: 40, max: 210 },
        lifespan: { min: 180, max: 520 },
        scale: { start: 1.1, end: 0 },
        gravityY: 260,
        maxAliveParticles: 160,
      })
      .setDepth(13);
    this.shots = Array.from({ length: 14 }, () => ({
      image: this.sprite('boom-0', DEPTH.front).setVisible(false),
      name: 'boom',
      frames: 0,
      fps: 18,
      time: Infinity,
    }));
    this.cancel = [
      bus.on('dimensional:charge', ({ id, seconds }) => {
        if (swordById(id).special.pattern !== 'rift') this.charge = { id, time: 0, seconds };
      }),
      bus.on('dimensional:end', () => (this.charge = null)),
      bus.on('special:cast', ({ id, x, y }) => {
        this.charge = null;
        this.glow = { life: 1, x, y: y - 34, tint: color(swordById(id).colors.main) };
        this.burst(x, y - 34, id, 16);
      }),
      bus.on('special:born', ({ id, x, y }) => this.burst(x, y - 6, id, 7)),
      bus.on('special:beat', ({ id, x, y }) => this.onBeat(id, x, y)),
      bus.on('special:spent', ({ id, x, y }) => this.onSpent(id, x, y)),
      bus.on('sword:blast', ({ x, y }) => {
        this.play('boom', 6, x, y, 1.5);
        this.burst(x, y, 'ember', 18);
      }),
      bus.on('sword:mended', ({ x, y }) => {
        for (let i = 0; i < 10; i++) this.spark(x + (Math.random() - 0.5) * 26, y - Math.random() * 54, 0x7dff8a, 1);
      }),
    ];
  }

  /** `hero` é o meio dos pés do Paulinho, já suavizado. */
  render(dt: number, alpha: number, hero: Place & { facing: 1 | -1 }, enemies: readonly Enemy[]): void {
    const alive = this.strikes();
    for (const [strike, piece] of this.pieces) {
      if (alive.includes(strike)) continue;
      for (const image of piece.images) image.destroy();
      this.pieces.delete(strike);
    }
    this.back.clear();
    this.graphics.clear();
    for (const strike of alive) {
      if (strike.age < 0) continue;
      let piece = this.pieces.get(strike);
      if (!piece) this.pieces.set(strike, (piece = this.build(strike)));
      const { previous, x, y, attached } = strike;
      const at = attached
        ? hero
        : { x: Phaser.Math.Linear(previous.x, x, alpha), y: Phaser.Math.Linear(previous.y, y, alpha) };
      piece.draw(strike.age, at);
    }
    for (const shot of this.shots) this.advance(shot, dt);
    this.renderCharge(dt, hero);
    this.renderAfflictions(dt, enemies);
  }

  destroy(): void {
    for (const stop of this.cancel) stop();
  }

  private sprite(frame: string, depth: number): Image {
    return this.scene.add.image(0, 0, SHOP_TEXTURES.specials, frame).setDepth(depth);
  }

  private build(strike: Strike): Piece {
    const { life, index, facing, sword } = strike;
    const { special, id, colors } = sword;
    /** 1 no meio da vida e 0 no fim. */
    const fade = (age: number, time = 0.18) => clamp((life - age) / time);
    /** Irrompe do chão, balança e afunda de volta. */
    const sprout = (frame: string, size: number, sway = 0): Piece => {
      const image = this.sprite(frame, DEPTH.actors).setOrigin(0.5, 1);
      return {
        images: [image],
        draw: (age, { x, y }) => {
          const grown = spring(age / 0.16) * fade(age);
          image
            .setPosition(snap(x), snap(y) + 2)
            .setScale(size * facing * (0.55 + 0.45 * Math.min(1, grown)), Math.max(0.01, size * grown))
            .setRotation(Math.sin(age * 15 + index) * sway);
        },
      };
    };
    switch (id) {
      case 'crystal': {
        const size = [0.86, 1, 1.12][index % 3]!;
        return sprout(`crystal-${index % 3}`, size * (1 + index * 0.03), 0);
      }
      case 'wood':
        return sprout(`root-${index % 3}`, 0.85 + (index % 3) * 0.12, 0.07);
      case 'candle': {
        const image = this.sprite('wisp-0', DEPTH.front).setOrigin(0.5, 0.8);
        const light = this.light(0xff8a2a, 0.55);
        return {
          images: [image, light],
          draw: (age, { x, y }) => {
            const size = spring(age / 0.25) * fade(age) * 1.15;
            image
              .setFrame(`wisp-${Math.floor(age * 16 + index * 2) % 6}`)
              .setPosition(x, y)
              .setScale(size)
              // A chama deita para trás quando a alma acelera.
              .setRotation(Phaser.Math.Clamp(-strike.vx / 330, -1.1, 1.1));
            light.setPosition(x, y).setScale(size * 1.1);
            if (Math.random() < 0.45) this.spark(x, y + 4, color(colors.main), 1);
          },
        };
      }
      case 'corn': {
        const image = this.sprite('popcorn-0', DEPTH.front);
        return {
          images: [image],
          draw: (age, { x, y }) => {
            // Incha e treme antes de estourar.
            const swell = 1 + clamp((age - life * 0.6) / (life * 0.4)) * (0.5 + Math.sin(age * 60) * 0.2);
            image
              .setPosition(x, y)
              .setRotation(age * 11 * facing)
              .setScale(swell);
          },
        };
      }
      case 'shell':
        return this.jaws(strike);
      case 'spider':
        return this.legs(strike);
      case 'water': {
        const image = this.sprite('wave-0', DEPTH.front).setOrigin(0.5, 1);
        return {
          images: [image],
          draw: (age, { x, y }) => {
            const size = spring(age / 0.3) * fade(age, 0.25);
            image
              .setFrame(`wave-${Math.floor(age * 13) % 6}`)
              .setPosition(x, y + 3)
              .setScale(facing * (0.7 + 0.35 * size), 1.05 * size);
            for (let i = 0; i < 2; i++)
              this.spark(x + (Math.random() - 0.3) * 60 * facing, y - 20 - Math.random() * 62 * size, 0xc8faff, 1);
          },
        };
      }
      case 'floral': {
        const image = this.sprite('plant-2', DEPTH.actors).setOrigin(0.5, 1);
        return {
          images: [image],
          draw: (age, { x, y }) => {
            const grown = spring(age / 0.2) * fade(age);
            const since = Math.min(...special.beats.map((beat) => (age >= beat ? age - beat : Infinity)));
            const lunge = since < 0.14 ? 1 - since / 0.14 : 0;
            const frame = since < 0.12 ? 0 : since < 0.18 ? 1 : 2;
            image
              .setFrame(`plant-${frame}`)
              .setPosition(x + lunge * 14 * facing, y + 2)
              .setScale(facing * grown, Math.max(0.01, grown * (1 - lunge * 0.15)))
              .setRotation(Math.sin(age * 9 + index) * 0.08 + lunge * 0.3 * facing);
          },
        };
      }
      case 'witch': {
        const image = this.sprite(`bolt-${index % 3}`, DEPTH.front)
          .setOrigin(0.5, 1)
          .setBlendMode(Phaser.BlendModes.ADD);
        const ring = this.sprite('circle-0', DEPTH.actors).setBlendMode(Phaser.BlendModes.ADD);
        const light = this.light(0xa050ff, 1);
        return {
          images: [image, ring, light],
          draw: (age, { x, y }) => {
            const strength = fade(age, 0.22);
            const flicker = Math.floor(age * 30) % 3;
            image
              .setFrame(`bolt-${(index + flicker) % 3}`)
              .setPosition(x, y + 2)
              .setScale((flicker === 1 ? -1 : 1) * (0.6 + strength), 1.25)
              .setAlpha(strength);
            ring.setFrame(`circle-${Math.floor(age * 20) % 6}`).setPosition(x, y - 3);
            ring.setScale(0.5 + age * 1.4, 0.5 + age * 0.8).setAlpha(strength);
            light
              .setPosition(x, y - 16)
              .setScale(2.4 * strength)
              .setAlpha(strength);
          },
        };
      }
      case 'ember': {
        const image = this.sprite('meteor-0', DEPTH.front).setOrigin(0.75, 0.75);
        const light = this.light(0xff6a1a, 0.5);
        const fall = life - 0.1;
        return {
          images: [image, light],
          draw: (age, { x, y }) => {
            const left = Math.max(0, 1 - age / fall);
            const at = { x: x - facing * 130 * left, y: y - 12 - 195 * left };
            image
              .setFrame(`meteor-${Math.floor(age * 22) % 4}`)
              .setPosition(at.x, at.y)
              .setScale(facing * 0.95, 0.95)
              .setVisible(age < fall);
            light
              .setPosition(at.x, at.y)
              .setScale(1.6)
              .setVisible(age < fall);
            // Sombra que avisa onde a pedra vai cair.
            if (age < fall)
              this.graphics.fillStyle(0x000000, 0.45 * (1 - left)).fillEllipse(x, y - 1, 44 * (1 - left * 0.6), 6);
          },
        };
      }
      case 'flesh':
        return this.hand(strike);
      case 'horn': {
        const image = this.sprite('bull-0', DEPTH.front).setOrigin(0.55, 1);
        const echoes = [1, 2].map((i) =>
          this.sprite('bull-0', DEPTH.actors)
            .setOrigin(0.55, 1)
            .setAlpha(0.3 / i),
        );
        return {
          images: [image, ...echoes],
          draw: (age, { x, y }) => {
            const show = clamp(age / 0.12) * fade(age, 0.2);
            [image, ...echoes].forEach((one, i) =>
              one
                .setFrame(`bull-${Math.floor(age * 15 - i + 8) % 4}`)
                .setPosition(x - i * 20 * facing, y + 2)
                .setScale(facing * 1.05, 1.05)
                .setAlpha(show * (i ? 0.35 / i : 1)),
            );
            this.spark(x - facing * 30 + (Math.random() - 0.5) * 50, y - 3, 0xd8b48a, 1);
          },
        };
      }
      default:
        return this.nova(strike);
    }
  }

  /** A boca do abismo: sobe aberta em volta do alvo e fecha de uma vez. */
  private jaws({ facing, life, sword }: Strike): Piece {
    const snap = sword.special.beats[0]!;
    const back = this.sprite('jaws-1', DEPTH.front);
    const top = this.sprite('jaws-0', DEPTH.front);
    for (const jaw of [back, top]) jaw.setOrigin(0.5, 80 / 130);
    return {
      images: [back, top],
      draw: (age, { x, y }) => {
        const rise = spring(age / (snap * 0.7));
        const shut = clamp((age - snap + 0.05) / 0.05);
        const sink = clamp((age - life + 0.2) / 0.2);
        const chew = age > snap ? Math.sin((age - snap) * 46) * Math.max(0, 1 - (age - snap) * 4) * 4 : 0;
        const gap = 44 * rise * (1 - shut) + Math.abs(chew);
        const middle = y - 44 + (1 - rise) * 70 + sink * 60;
        top.setPosition(x, middle - gap).setRotation(-gap * 0.007 * facing);
        back.setPosition(x, middle + gap * 0.55).setRotation(gap * 0.004 * facing);
        for (const jaw of [back, top]) jaw.setScale(facing * 1.05, 1.05).setAlpha(Math.min(rise, 1 - sink));
      },
    };
  }

  /** Patas de aranha que saem das costas: erguem-se e furam o chão em cada batida. */
  private legs({ index, sword, life }: Strike): Piece {
    const side = index % 2 ? -1 : 1;
    const row = Math.floor(index / 2);
    const image = this.sprite('leg-0', index % 4 < 2 ? 9.6 : 10.8).setOrigin(8 / 136, 56 / 94);
    const late = index * sword.special.every;
    return {
      images: [image],
      draw: (age, { x, y }) => {
        const grown = spring(age / 0.14) * clamp((life - late * 0.5 - age) / 0.15);
        // Cada par bate um pouco fora do tempo dos outros.
        const clock = age + late - row * 0.03;
        const since = Math.min(...sword.special.beats.map((beat) => Math.abs(clock - beat)));
        const lifted = clamp((since - 0.05) / 0.1);
        const reach = 0.72 + row * 0.13;
        image
          .setPosition(x + side * (2 + row * 3), y - 33 - row * 2)
          .setScale(side * reach * grown, reach * grown)
          .setRotation(side * (0.06 - row * 0.07 - lifted * (0.3 + row * 0.07)));
      },
    };
  }

  /** O braço sai de um rasgo atrás do Paulinho, agarra e esmaga. */
  private hand({ facing, life, sword }: Strike): Piece {
    const [grab, crush] = sword.special.beats as [number, number];
    // Passa por trás do Paulinho, para ele continuar aparecendo.
    const image = this.sprite('hand-0', DEPTH.actors).setOrigin(0, 0.5);
    return {
      images: [image],
      draw: (age, { x, y }) => {
        const out = spring(age / (grab * 1.2));
        const back = clamp((age - life + 0.16) / 0.16);
        const closed = age > crush - 0.06;
        const shake = closed && age < crush + 0.16 ? (Math.floor(age * 50) % 2 ? 3 : -3) : 0;
        const reach = Math.max(0.02, out * (1 - back));
        image
          .setFrame(closed ? 'hand-1' : 'hand-0')
          .setPosition(x - facing * 16, y - 36 + shake)
          .setScale(facing * reach, 0.9 + 0.1 * out);
        const tear = 15 * Math.min(1, reach * 2);
        this.back.fillStyle(0x8a0c14, 0.9).fillEllipse(x - facing * 16, y - 36, tear, tear * 4.6);
        this.back.fillStyle(0x0a0204, 1).fillEllipse(x - facing * 16, y - 36, tear * 0.6, tear * 3.9);
      },
    };
  }

  /** Um anel de gelo prende tudo; depois cada bloco vira uma coluna de fogo. */
  private nova({ life, sword }: Strike): Piece {
    const { count, spacing, every, beats } = sword.special;
    const [, fire] = beats as [number, number];
    const spots = Array.from({ length: count }, (_, i) => i - (count - 1) / 2);
    const ice = spots.map((_, i) => this.sprite(`ice-${i % 3}`, DEPTH.actors).setOrigin(0.5, 1));
    const flames = spots.map(() => this.sprite('pillar-0', DEPTH.front).setOrigin(0.5, 1).setVisible(false));
    const light = this.light(0x8ae0ff, 0.8);
    let burst = false;
    return {
      images: [...ice, ...flames, light],
      draw: (age, { x, y }) => {
        spots.forEach((spot, i) => {
          const own = age - Math.abs(spot) * every;
          const px = x + spot * spacing;
          ice[i]!.setVisible(own > 0 && age < fire)
            .setPosition(px + (age > fire - 0.14 ? (Math.floor(age * 40) % 2) * 2 : 0), y + 2)
            .setScale(1, Math.max(0.01, spring(own / 0.12) * 1.15));
          const burning = age - fire - Math.abs(spot) * every;
          const strength = spring(burning / 0.1) * clamp((life - age) / 0.2);
          flames[i]!.setVisible(burning > 0)
            .setFrame(`pillar-${Math.floor(age * 18 + i * 2) % 6}`)
            .setPosition(px, y + 3)
            .setScale(0.85 + 0.15 * strength, Math.max(0.01, strength * (1 - Math.abs(spot) * 0.1)));
        });
        light
          .setPosition(x, y - 30)
          .setScale(5)
          .setTint(age < fire ? 0x6ad0ff : 0xff8a2a)
          .setAlpha(0.55 * clamp((life - age) / 0.3));
        if (burst || age < fire) return;
        burst = true;
        for (const spot of spots) this.burst(x + spot * spacing, y - 20, 'elemental', 7);
      },
    };
  }

  private light(tint: number, alpha: number): Image {
    return this.scene.add
      .image(0, 0, TEXTURES.glow)
      .setDepth(DEPTH.behind)
      .setTint(tint)
      .setAlpha(alpha)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  private onBeat(id: SwordId, x: number, y: number): void {
    if (id === 'ember') this.play('boom', 6, x, y - 22, 1.35);
    if (id === 'shell') this.burst(x, y - 40, id, 26);
    if (id === 'witch' || id === 'ember') this.burst(x, y - 8, id, 12);
  }

  private onSpent(id: SwordId, x: number, y: number): void {
    if (id === 'corn') {
      this.play('pop', 5, x, y, 1.3);
      this.play(`popcorn-${1 + (this.nextShot % 3)}`, 0, x, y, 1.15);
    }
    if (id === 'candle') this.play('boom', 6, x, y, 0.75);
    if (id === 'water') {
      this.play('splash', 6, x, y - 30, 1.7);
      this.burst(x, y - 30, id, 30);
    }
    if (id === 'horn') this.burst(x, y - 30, id, 26);
  }

  /** Animação que toca uma vez. Com zero quadros, é um desenho só, que sobe e some. */
  private play(name: string, frames: number, x: number, y: number, scale: number): void {
    const shot = this.shots[this.nextShot]!;
    this.nextShot = (this.nextShot + 1) % this.shots.length;
    Object.assign(shot, { name, frames, time: 0 });
    shot.image
      .setFrame(frames ? `${name}-0` : name)
      .setPosition(x, y)
      .setScale(scale)
      .setAlpha(1)
      .setVisible(true);
  }

  private advance(shot: OneShot, dt: number): void {
    if (shot.time === Infinity) return;
    shot.time += dt;
    const length = shot.frames ? shot.frames / shot.fps : 0.5;
    if (shot.time >= length) {
      shot.time = Infinity;
      shot.image.setVisible(false);
    } else if (shot.frames) shot.image.setFrame(`${shot.name}-${Math.floor(shot.time * shot.fps)}`);
    else shot.image.setAlpha(1 - shot.time / length).setRotation(shot.time * 5);
  }

  private burst(x: number, y: number, id: SwordId, count: number): void {
    const { main, light, dark } = swordById(id).colors;
    for (const [tint, share] of [
      [main, 0.5],
      [light, 0.3],
      [dark, 0.2],
    ] as const)
      this.spark(x, y, color(tint), Math.ceil(count * share));
  }

  private spark(x: number, y: number, tint: number, count: number): void {
    this.sparks.setParticleTint(tint);
    this.sparks.explode(count, x, y);
  }

  /** Energia que corre para o Paulinho enquanto ele prepara o golpe, e o clarão quando ele solta. */
  private renderCharge(dt: number, hero: Place): void {
    if (this.glow) {
      this.glow.life -= dt * 3.2;
      const { life, x, y, tint } = this.glow;
      this.halo
        .setVisible(life > 0)
        .setPosition(x, y)
        .setTint(tint)
        .setAlpha(Math.max(0, life))
        .setScale(2 + (1 - life) * 4);
      if (life <= 0) this.glow = null;
    }
    if (!this.charge) return;
    this.charge.time += dt;
    const { id, time, seconds } = this.charge;
    const { colors } = swordById(id);
    const progress = clamp(time / seconds);
    for (let i = 0; i < 12; i++) {
      const turn = i * 2.4 + time * 5;
      const near = 62 * (1 - ((progress * 1.6 + i / 12) % 1));
      const x = hero.x + Math.cos(turn) * near;
      const y = hero.y - 34 + Math.sin(turn) * near * 0.8;
      this.graphics.fillStyle(color(i % 3 ? colors.main : colors.light), 0.9).fillRect(x, y, 2, 2);
    }
    this.graphics
      .lineStyle(1, color(colors.main), 0.8 * progress)
      .strokeEllipse(hero.x, hero.y - 1, 70 * progress, 10 * progress);
  }

  /** Brasas, gotas de veneno e geada saindo de quem está sofrendo. */
  private renderAfflictions(dt: number, enemies: readonly Enemy[]): void {
    this.nextAche -= dt;
    if (this.nextAche > 0) return;
    this.nextAche = 0.07;
    for (const { afflictions, hurtbox } of enemies) {
      for (const kind of ['burn', 'poison', 'chill'] as const) {
        if (!afflictions?.has(kind)) continue;
        const x = hurtbox.x + Math.random() * hurtbox.width;
        this.spark(x, hurtbox.y + Math.random() * hurtbox.height, AFFLICTION_TINTS[kind], 1);
      }
    }
  }
}
