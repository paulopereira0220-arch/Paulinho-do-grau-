import type Phaser from 'phaser';
import { sceneryConfig } from '../../data';
import type { EventBus } from '../../services/EventBus';
import { random } from '../graveyardArt';
import { TEXTURES } from '../placeholderTextures';
import { isSolid, tileToWorld, type RoomData } from '../roomData';
import { CROW_FRAME, type CrowPose } from './livingArt';

interface Crow {
  image: Phaser.GameObjects.Image;
  flying: boolean;
  vx: number;
  vy: number;
  /** Tempo até mudar de pose e fase da batida de asas. */
  wait: number;
  beat: number;
}

const WINGS: readonly CrowPose[] = ['up', 'middle', 'down', 'middle'];

/** Corvos pousados que fogem quando alguém chega perto, e um bando que cruza o céu de vez em quando. */
export class Crows {
  private readonly perched: Crow[];
  private readonly flock: Crow[];
  private nextFlock = 4;
  private direction: 1 | -1 = 1;
  private readonly chance = random(271);

  constructor(
    scene: Phaser.Scene,
    room: RoomData,
    private readonly bus: EventBus,
  ) {
    const create = (x: number, y: number, depth: number): Crow => ({
      image: scene.add
        .image(x, y, TEXTURES.crow, 'rest')
        .setOrigin(CROW_FRAME.originX / CROW_FRAME.width, CROW_FRAME.originY / CROW_FRAME.height)
        .setDepth(depth),
      flying: false,
      vx: 0,
      vy: 0,
      wait: this.chance() * 2,
      beat: this.chance() * 4,
    });
    this.perched = this.perches(room).map(({ x, y }) => {
      const crow = create(x, y, 7);
      crow.image.setFlipX(this.chance() > 0.5);
      return crow;
    });
    this.flock = Array.from({ length: sceneryConfig.crows.flock }, () => {
      const crow = create(-100, 0, -22);
      crow.image.setScrollFactor(0).setScale(0.6).setAlpha(0.65).setVisible(false);
      return crow;
    });
  }

  update(player: { x: number; y: number }, viewWidth: number, dt: number): void {
    for (const crow of this.perched) this.updatePerched(crow, player, dt);
    this.updateFlock(viewWidth, dt);
  }

  /** Escolhe pontos espalhados pelo chão, longe de portas, inimigos e do começo da sala. */
  private perches(room: RoomData): { x: number; y: number }[] {
    const width = room.tiles[0]!.length;
    const busy = [room.spawn.x, ...room.enemies.map(({ x }) => x), ...room.doors.map(({ arrive }) => arrive.x)];
    const spots: { x: number; y: number }[] = [];
    for (let x = 4; x < width - 4; x++) {
      if (busy.some((other) => Math.abs(other - x) < 6)) continue;
      const y = room.tiles.findIndex((_, ty) => ty > 4 && !isSolid(room, x, ty) && isSolid(room, x, ty + 1));
      if (y > 0) spots.push(tileToWorld({ x, y }));
    }
    const count = Math.min(sceneryConfig.crows.perRoom, Math.floor(spots.length / 6));
    return Array.from(
      { length: count },
      (_, i) => spots[Math.floor(((i + 0.2 + this.chance() * 0.6) / count) * spots.length)]!,
    );
  }

  private updatePerched(crow: Crow, player: { x: number; y: number }, dt: number): void {
    const { image } = crow;
    if (!image.visible) return;
    if (crow.flying) {
      crow.vy = Math.max(-150, crow.vy - 190 * dt);
      image.x += crow.vx * dt;
      image.y += crow.vy * dt;
      this.flap(crow, 15, dt);
      if (image.y < -40) image.setVisible(false);
      return;
    }
    const dx = image.x - player.x;
    if (Math.hypot(dx, image.y - player.y) < sceneryConfig.crows.scareDistance) {
      crow.flying = true;
      crow.vx = (dx < 0 ? -1 : 1) * (80 + this.chance() * 50);
      crow.vy = -50;
      image.setFlipX(crow.vx < 0).setDepth(15);
      this.bus.emit('scenery:crow');
      return;
    }
    crow.wait -= dt;
    if (crow.wait > 0) return;
    const roll = this.chance();
    image.setFrame(roll < 0.45 ? 'rest' : roll < 0.7 ? 'look' : 'peck');
    if (roll > 0.93) image.setFlipX(!image.flipX);
    crow.wait = roll < 0.7 ? 0.5 + this.chance() * 1.6 : 0.16;
  }

  private updateFlock(viewWidth: number, dt: number): void {
    this.nextFlock -= dt;
    if (this.nextFlock <= 0) {
      this.nextFlock = sceneryConfig.crows.flockEvery * (0.7 + this.chance() * 0.6);
      this.direction = this.chance() > 0.5 ? 1 : -1;
      const height = 40 + this.chance() * 60;
      this.flock.forEach((crow, i) => {
        const behind = 20 + i * 20 + this.chance() * 12;
        crow.image
          .setPosition(this.direction === 1 ? -behind : viewWidth + behind, height + (i % 2 ? 1 : -1) * i * 6)
          .setFlipX(this.direction === -1)
          .setVisible(true);
        crow.vx = this.direction * (44 + this.chance() * 8);
      });
    }
    for (const crow of this.flock) {
      if (!crow.image.visible) continue;
      crow.image.x += crow.vx * dt;
      crow.image.y += Math.sin(crow.beat) * 5 * dt;
      this.flap(crow, 8, dt);
      if (crow.image.x < -160 || crow.image.x > viewWidth + 160) crow.image.setVisible(false);
    }
  }

  private flap(crow: Crow, speed: number, dt: number): void {
    crow.beat += dt * speed;
    crow.image.setFrame(WINGS[Math.floor(crow.beat) % WINGS.length]!);
  }
}
