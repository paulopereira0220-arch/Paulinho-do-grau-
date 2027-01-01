import Phaser from 'phaser';
import { random } from '../../art/noise';
import { viewOf } from '../../core/GameCamera';
import { sceneryConfig } from '../../data';
import { SHOP_TEXTURES } from '../../weapons/swordArt';
import { TEXTURES } from '../placeholderTextures';
import { isSolid, TILE_SIZE, type RoomData } from '../roomData';
import { planAmbience, type AmbienceKind, type AmbienceSpot } from './ambiencePlan';
import type { Wind } from './Wind';

interface Point {
  x: number;
  y: number;
}
interface Moment {
  wind: Wind;
  /** Segundos desde que a sala abriu. */
  time: number;
  dt: number;
  player: Point;
  /** Velocidade do Paulinho, para as correntes balançarem quando ele passa. */
  speed: number;
}
interface Ornament {
  spot: AmbienceSpot;
  images: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle)[];
  update: (moment: Moment) => void;
}

const BEHIND = -2;
/** Por cima do breu: o que brilha no escuro. */
const SHINING = 8;
const FIRE = 0xffa040;
const ICE_FIRE = 0x66c8ff;
/** Ponta do braço do poste, em relação ao pé dele. */
const POST_TIP = { x: 11, y: -68 };

/** Enfeites vivos presos à sala: fogo, correntes, bichos e assombrações. Só desenho. */
export class Ambience {
  private readonly ornaments: Ornament[];
  private readonly storm: { bolt: Phaser.GameObjects.Image; flash: Phaser.GameObjects.Rectangle } | null;
  private readonly chance = random(733);
  private time = 0;
  private nextBolt: number;
  private flashed = 9;
  private lastX: number | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: RoomData,
  ) {
    const build = this.builders();
    this.ornaments = planAmbience(room).map((spot) => ({ spot, ...build[spot.kind](spot) }));
    this.nextBolt = sceneryConfig.storm.every * 0.5;
    this.storm =
      room.theme === 'graveyard'
        ? {
            bolt: scene.add
              .image(0, -12, SHOP_TEXTURES.living, 'storm-0')
              .setOrigin(0.5, 0)
              .setDepth(-26)
              .setScrollFactor(0)
              .setVisible(false),
            flash: scene.add
              .rectangle(0, 0, 10, 10, 0xdff2ff)
              .setOrigin(0)
              .setDepth(-15)
              .setScrollFactor(0)
              .setVisible(false),
          }
        : null;
  }

  update(wind: Wind, player: Point, dt: number): void {
    this.time += dt;
    const { scrollX, scrollY } = this.scene.cameras.main;
    const { width, height } = viewOf(this.scene);
    const speed = this.lastX === null || dt === 0 ? 0 : (player.x - this.lastX) / dt;
    this.lastX = player.x;
    const moment = { wind, time: this.time, dt, player, speed };
    for (const { spot, images, update } of this.ornaments) {
      // Fora da tela ninguém vê: não gasta o celular.
      const near =
        spot.x > scrollX - 130 &&
        spot.x < scrollX + width + 130 &&
        spot.y > scrollY - 190 &&
        spot.y < scrollY + height + 190;
      for (const image of images) image.setVisible(near);
      if (near) update(moment);
    }
    this.updateStorm(width, height, dt);
  }

  /** Relâmpago longe, atrás do mosteiro, com um clarão fraco que apaga devagar. */
  private updateStorm(width: number, height: number, dt: number): void {
    if (!this.storm) return;
    const { bolt, flash } = this.storm;
    this.nextBolt -= dt;
    this.flashed += dt;
    if (this.nextBolt <= 0) {
      this.nextBolt = sceneryConfig.storm.every * (0.6 + this.chance() * 0.9);
      this.flashed = 0;
      bolt
        .setFrame(`storm-${Math.floor(this.chance() * 3)}`)
        .setX(Math.round(width * (0.1 + this.chance() * 0.8)))
        .setFlipX(this.chance() > 0.5);
    }
    const glow = Math.max(0, 1 - this.flashed / 0.7) ** 2;
    bolt.setVisible(this.flashed < 0.28).setAlpha(1 - this.flashed * 2.4);
    flash
      .setVisible(glow > 0)
      .setSize(width, height)
      .setAlpha(glow * sceneryConfig.storm.flash);
  }

  private sprite(frame: string, x: number, y: number, depth = BEHIND): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, SHOP_TEXTURES.living, frame).setDepth(depth);
  }

  private light(x: number, y: number, tint: number, scale: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(x, y, TEXTURES.glow)
      .setTint(tint)
      .setScale(scale)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(SHINING);
  }

  private builders(): Record<AmbienceKind, (spot: AmbienceSpot) => Omit<Ornament, 'spot'>> {
    return {
      torch: (spot) => this.torch(spot, 'torch', FIRE),
      torchBlue: (spot) => this.torch(spot, 'torchBlue', ICE_FIRE),
      lantern: (spot) => this.lantern(spot),
      candles: (spot) => this.candles(spot),
      chandelier: (spot) => this.hanging(spot, 'chandelier', { frames: 6, light: 84, force: 2.5 }),
      chain: (spot) => this.hanging(spot, 'chain', { force: 7 }),
      cage: (spot) => this.hanging(spot, 'cage', { force: 4 }),
      hanged: (spot) => this.hanging(spot, 'hanged', { force: 6 }),
      banner: (spot) => this.banner(spot, 'banner'),
      bannerBlue: (spot) => this.banner(spot, 'bannerBlue'),
      spider: (spot) => this.spider(spot),
      bat: (spot) => this.bat(spot),
      rat: (spot) => this.rat(spot),
      ghost: (spot) => this.ghost(spot),
      deadHand: (spot) => this.deadHand(spot),
      eyes: (spot) => this.eyes(spot),
      drip: (spot) => this.drip(spot),
      bubble: (spot) => this.bubble(spot),
    };
  }

  /** Tocha em cima de um pé de ferro. */
  private torch({ x, y, floor, seed }: AmbienceSpot, name: string, tint: number) {
    const iron = (width: number, top: number, tone: number, left = x) =>
      this.scene.add
        .rectangle(left, top, width, floor - top, tone)
        .setOrigin(0.5, 0)
        .setDepth(BEHIND);
    const stand = [
      iron(5, y + 36, 0x0a0d0f),
      iron(3, y + 36, 0x3b4348),
      iron(1, y + 36, 0x6d777b, x - 1),
      iron(17, floor - 3, 0x0a0d0f),
      iron(13, floor - 2, 0x3b4348),
    ];
    const fire = this.sprite(`${name}-0`, x, y).setOrigin(0.5, 0);
    const light = this.light(x, y + 16, tint, 2.5);
    return {
      images: [...stand, fire, light],
      update: ({ time }: Moment) => {
        fire.setFrame(`${name}-${frameAt(time * 10 + seed * 40, 6)}`);
        light.setAlpha(0.3 + flicker(time, seed) * 0.09).setScale(2.5 + flicker(time, seed + 0.3) * 0.12);
      },
    };
  }

  private candles({ x, y, seed }: AmbienceSpot) {
    const wax = this.sprite('candles-0', x, y).setOrigin(0.5, 1);
    const light = this.light(x, y - 20, FIRE, 1.4);
    return {
      images: [wax, light],
      update: ({ time }: Moment) => {
        wax.setFrame(`candles-${frameAt(time * 8 + seed * 40, 6)}`);
        light.setAlpha(0.3 + flicker(time, seed) * 0.08);
      },
    };
  }

  private lantern({ x, y, seed }: AmbienceSpot) {
    const side = seed > 0.5 ? 1 : -1;
    const tip = { x: x + POST_TIP.x * side, y: y + POST_TIP.y };
    const post = this.sprite('post-0', x, y)
      .setOrigin(0.5, 1)
      .setFlipX(side < 0);
    const lamp = this.sprite('lantern-0', tip.x, tip.y).setOrigin(0.5, 0);
    const light = this.light(tip.x, tip.y, FIRE, 2.2);
    const swing = new Swing(9);
    return {
      images: [post, lamp, light],
      update: (moment: Moment) => {
        const angle = swing.update(moment, tip.x, tip.y + 26);
        lamp.setAngle(angle).setFrame(`lantern-${frameAt(moment.time * 8 + seed * 40, 6)}`);
        const turn = Phaser.Math.DegToRad(angle);
        light
          .setPosition(tip.x - Math.sin(turn) * 20, tip.y + Math.cos(turn) * 20)
          .setAlpha(0.32 + flicker(moment.time, seed) * 0.08);
      },
    };
  }

  /** O que pende do teto balança com o vento e quando o Paulinho esbarra. */
  private hanging(
    { x, y, seed }: AmbienceSpot,
    name: string,
    { frames = 1, light = 0, force }: { frames?: number; light?: number; force: number },
  ) {
    const body = this.sprite(`${name}-0`, x, y - 2).setOrigin(0.5, 0);
    const glow = light > 0 ? this.light(x, y + light, FIRE, 3.2) : null;
    const swing = new Swing(force);
    return {
      images: glow ? [body, glow] : [body],
      update: (moment: Moment) => {
        const angle = swing.update(moment, x, y + 80);
        body.setAngle(angle);
        if (frames > 1) body.setFrame(`${name}-${frameAt(moment.time * 8 + seed * 40, frames)}`);
        const turn = Phaser.Math.DegToRad(angle);
        glow
          ?.setPosition(x - Math.sin(turn) * light, y + Math.cos(turn) * light)
          .setAlpha(0.3 + flicker(moment.time, seed) * 0.07);
      },
    };
  }

  private banner({ x, y, seed }: AmbienceSpot, name: string) {
    const cloth = this.sprite(`${name}-0`, x, y, BEHIND - 1).setOrigin(0.5, 0);
    return {
      images: [cloth],
      update: ({ time, wind }: Moment) => {
        cloth.setFrame(`${name}-${frameAt(time * (5 + wind.strength(x) * 4) + seed * 40, 6)}`);
      },
    };
  }

  /** Desce pelo fio devagar e sobe correndo quando alguém chega perto. */
  private spider({ x, y, floor, seed }: AmbienceSpot) {
    const body = this.sprite('spider-0', x, y);
    const thread = this.scene.add.image(x, y, TEXTURES.spark).setOrigin(0.5, 0).setTint(0x9aa4a8).setAlpha(0.5);
    thread.setDepth(BEHIND);
    const longest = Math.min(120, floor - y - 54);
    let drop = 12;
    return {
      images: [thread, body],
      update: ({ time, dt, player }: Moment) => {
        const scared = Math.abs(player.x - x) < 64;
        const goal = scared ? 8 : 14 + (longest - 14) * (0.5 + 0.5 * Math.sin(time * 0.45 + seed * 20));
        const step = (scared ? 170 : 26) * dt;
        const moving = Math.abs(goal - drop) > step;
        drop += Phaser.Math.Clamp(goal - drop, -step, step);
        const aside = Math.sin(time * 1.3 + seed * 9) * drop * 0.03;
        body.setPosition(x + aside, y + drop).setFrame(`spider-${moving ? frameAt(time * (scared ? 16 : 5), 2) : 0}`);
        thread.setDisplaySize(1, drop - 6);
      },
    };
  }

  private bat({ x, y, seed }: AmbienceSpot) {
    const body = this.sprite('bat-0', x, y, 6);
    return {
      images: [body],
      update: ({ time }: Moment) => {
        const turn = time * (0.5 + seed * 0.3) + seed * 30;
        body
          .setPosition(x + Math.sin(turn) * 105, y + Math.sin(turn * 2.3) * 20 + Math.sin(time * 9) * 2)
          .setFlipX(Math.cos(turn) < 0)
          .setFrame(`bat-${frameAt(time * 13 + seed * 9, 4)}`)
          .setAlpha(0.85);
      },
    };
  }

  /** Fareja o chão e foge para longe. Volta quando ninguém está olhando. */
  private rat({ x, y, seed }: AmbienceSpot) {
    const body = this.sprite('rat-0', x, y + 1, 6).setOrigin(0.5, 1);
    let running = 0;
    let gone = 0;
    let wait = 0;
    return {
      images: [body],
      update: ({ time, dt, player }: Moment) => {
        if (gone > 0) {
          body.setVisible(false);
          gone -= dt;
          if (gone <= 0 && Math.abs(player.x - x) < 220) gone = 1;
          if (gone <= 0) body.setX(x);
          return;
        }
        if (running === 0) {
          wait -= dt;
          if (wait <= 0) {
            wait = 0.8 + ((time * 7 + seed * 5) % 1) * 2;
            body.setFlipX(!body.flipX);
          }
          body.setFrame(`rat-${frameAt(time * 2 + seed * 9, 2)}`);
          if (Math.hypot(player.x - body.x, player.y - y) < 92) running = player.x < body.x ? 1 : -1;
          return;
        }
        body.x += running * 175 * dt;
        body.setFlipX(running < 0).setFrame(`rat-${frameAt(time * 18, 5)}`);
        const column = Math.floor((body.x + running * 14) / TILE_SIZE);
        const row = Math.round(y / TILE_SIZE);
        const blocked = isSolid(this.room, column, row - 1) || !isSolid(this.room, column, row);
        // Some numa fresta quando o caminho acaba.
        if (!blocked && Math.abs(body.x - x) < 300) return;
        running = 0;
        gone = 9;
      },
    };
  }

  /** Vaga no fundo e se desfaz quando alguém chega perto. */
  private ghost({ x, y, seed }: AmbienceSpot) {
    const body = this.sprite('ghost-0', x, y + 28, BEHIND - 2);
    let fear = 0;
    return {
      images: [body],
      update: ({ time, dt, player }: Moment) => {
        const turn = time * 0.22 + seed * 30;
        const at = x + Math.sin(turn) * 70;
        const close = Math.hypot(player.x - at, player.y - 20 - body.y) < 78;
        fear = Phaser.Math.Clamp(fear + (close ? dt * 2.2 : -dt * 0.4), 0, 1);
        const presence = Phaser.Math.Clamp(Math.sin(time * 0.31 + seed * 17) * 1.4 + 0.5, 0, 1);
        body
          .setPosition(at, y + 28 + Math.sin(time * 1.1 + seed * 8) * 8 - fear * 16)
          .setFlipX(Math.cos(turn) < 0)
          .setFrame(`ghost-${frameAt(time * 6 + seed * 9, 6)}`)
          .setScale(1 - fear * 0.25, 1 + fear * 0.5)
          .setAlpha(presence * (1 - fear) * 0.62);
      },
    };
  }

  /** Mão que sai da terra quando sente passos. */
  private deadHand({ x, y, seed }: AmbienceSpot) {
    const hand = this.sprite('deadHand-0', x, y + 2, 6)
      .setOrigin(0.5, 1)
      .setFlipX(seed > 0.5);
    let out = 0;
    return {
      images: [hand],
      update: ({ time, dt, player }: Moment) => {
        const near = Math.abs(player.x - x) < 120 && Math.abs(player.y - y) < 60;
        const restless = Math.sin(time * 0.6 + seed * 25) > 0.72;
        out = Phaser.Math.Clamp(out + (near || restless ? dt * 2.4 : -dt * 1.5), 0, 1);
        // Toda para fora, os dedos ficam se mexendo.
        const frame = out >= 1 ? 3 + frameAt(time * 5 + seed * 3, 2) : Math.min(3, Math.floor(out * 4));
        hand.setFrame(`deadHand-${frame}`).setAngle(out >= 1 ? Math.sin(time * 3 + seed * 9) * 5 : 0);
      },
    };
  }

  /** Olhos que piscam no escuro e se fecham quando a luz do Paulinho chega. */
  private eyes({ x, y, seed }: AmbienceSpot) {
    const pair = this.sprite('eyes-0', x, y, SHINING);
    return {
      images: [pair],
      update: ({ time, player }: Moment) => {
        const beat = (time * 0.8 + seed * 13) % 3.4;
        const awake = Math.sin(time * 0.37 + seed * 21) > -0.35 && Math.abs(player.x - x) > 105;
        const blink = beat < 0.07 || (beat > 0.13 && beat < 0.17) ? 2 : beat < 0.17 ? 1 : 0;
        pair
          .setVisible(awake)
          .setFrame(`eyes-${blink}`)
          .setX(x + Math.round(Math.sin(time * 0.7 + seed * 9) * 2))
          .setAlpha(0.85);
      },
    };
  }

  /** Gota que se solta do teto e estoura no chão. */
  private drip({ x, y, floor, seed }: AmbienceSpot) {
    const drop = this.sprite('drip-0', x, y, 6);
    if (this.room.theme === 'blood') drop.setTint(0xd01812);
    const every = 1.8 + seed * 2.6;
    const fall = Math.sqrt((2 * (floor - y)) / 620);
    return {
      images: [drop],
      update: ({ time }: Moment) => {
        const age = (time + seed * 20) % (every + fall);
        // Primeiro engorda no teto, depois cai cada vez mais rápido.
        const falling = age - 0.5;
        const splash = Math.floor((falling - fall) * 14);
        if (splash >= 0) drop.setFrame(`drip-${Math.min(4, splash + 1)}`).setPosition(x, floor - 5);
        else drop.setFrame('drip-0').setPosition(x, y + 2 + Math.max(0, falling) ** 2 * 310);
        drop.setVisible(splash < 4);
      },
    };
  }

  /** O sangue do chão ferve no salão do demônio. */
  private bubble({ x, y, seed }: AmbienceSpot) {
    const foam = this.sprite('bubble-0', x, y + 2, 6).setOrigin(0.5, 1);
    const every = 1.4 + seed * 2.2;
    return {
      images: [foam],
      update: ({ time }: Moment) => {
        const age = time + seed * 20;
        const frame = Math.floor((age % every) * 7);
        const side = ((Math.floor(age / every) * 37) % 41) - 20;
        foam.setVisible(frame < 5).setFrame(`bubble-${Math.min(4, frame)}`);
        foam.setX(x + side);
      },
    };
  }
}

/** Pêndulo simples, empurrado pelo vento e por quem passa. */
class Swing {
  private angle = 0;
  private speed = 0;

  constructor(private readonly force: number) {}

  update({ wind, dt, player, speed }: Moment, x: number, y: number): number {
    const touching = Math.abs(player.x - x) < 16 && Math.abs(player.y - 26 - y) < 46;
    const push = touching ? Phaser.Math.Clamp(-speed * 1.6, -420, 420) : 0;
    const rest = wind.sway(x, 1.4) * this.force;
    this.speed += ((rest - this.angle) * 14 - this.speed * 0.9 + push) * dt;
    this.angle = Phaser.Math.Clamp(this.angle + this.speed * dt, -38, 38);
    return this.angle;
  }
}

const frameAt = (value: number, count: number): number => Math.floor(value) % count;
/** Tremor de chama, de -1 a 1. */
const flicker = (time: number, seed: number): number =>
  Math.sin(time * 11 + seed * 40) * 0.6 + Math.sin(time * 27 + seed * 90) * 0.4;
