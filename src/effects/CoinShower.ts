import Phaser from 'phaser';
import type { EventBus } from '../services/EventBus';
import { COIN_FRAMES, SHOP_TEXTURES } from '../weapons/swordArt';

const COUNT = 48;
const GRAVITY = 560;
/** Tempo pulando no chão antes de voar até o Paulinho. */
const LOOSE = 0.7;
const TRAVEL = 0.38;

interface Coin {
  image: Phaser.GameObjects.Image;
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Moedas que pulam dos mortos, quicam e voam até o Paulinho. É só enfeite: o valor já foi somado. */
export class CoinShower {
  private readonly coins: Coin[];
  private readonly stop: () => void;
  private next = 0;

  constructor(
    scene: Phaser.Scene,
    bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {
    this.coins = Array.from({ length: COUNT }, () => ({
      image: scene.add.image(0, 0, SHOP_TEXTURES.coin, '0').setDepth(12.5).setVisible(false),
      time: Infinity,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    }));
    this.stop = bus.on('enemy:died', ({ x, y, coins }) => {
      if (coins <= 0) return;
      const shown = coins >= 1000 ? COUNT : 5;
      for (let i = 0; i < shown; i++) {
        const wide = shown > 10 ? 190 : 80;
        Object.assign(this.coins[this.next++ % COUNT]!, {
          time: -i * (shown > 10 ? 0.03 : 0.02),
          x,
          y: y - 8,
          vx: (Math.random() - 0.5) * 2 * wide,
          vy: -130 - Math.random() * (shown > 10 ? 210 : 90),
        });
      }
    });
  }

  render(dt: number, player: { x: number; y: number }): void {
    for (const coin of this.coins) {
      if (coin.time > LOOSE + TRAVEL) {
        coin.image.setVisible(false);
        continue;
      }
      coin.time += dt;
      if (coin.time > 0 && coin.time < LOOSE) this.bounce(coin, dt);
      const pull = Phaser.Math.Clamp((coin.time - LOOSE) / TRAVEL, 0, 1) ** 2;
      coin.image
        .setVisible(coin.time > 0)
        .setFrame(`${Math.floor(Math.max(0, coin.time) * 18 + coin.vx) & (COIN_FRAMES - 1)}`)
        .setScale(0.75)
        .setPosition(Phaser.Math.Linear(coin.x, player.x, pull), Phaser.Math.Linear(coin.y, player.y - 30, pull));
    }
  }

  destroy(): void {
    this.stop();
  }

  private bounce(coin: Coin, dt: number): void {
    coin.vy += GRAVITY * dt;
    if (this.solidAt(coin.x + coin.vx * dt, coin.y)) coin.vx *= -0.5;
    if (coin.vy > 0 && this.solidAt(coin.x, coin.y + 6 + coin.vy * dt)) {
      coin.vy *= -0.5;
      coin.vx *= 0.7;
    }
    coin.x += coin.vx * dt;
    coin.y += coin.vy * dt;
  }
}
