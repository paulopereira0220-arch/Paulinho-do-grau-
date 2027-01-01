import type Phaser from 'phaser';
import { patches } from '../../art/noise';
import { sceneryConfig } from '../../data';
import { grassTexture } from '../placeholderTextures';
import { isSolid, tileToWorld, type RoomData } from '../roomData';
import { GRASS_FRAME, GRASS_KINDS, GRASS_SWAYS, swayFrame, type GrassTheme } from './livingArt';
import type { Wind } from './Wind';

interface Tuft {
  image: Phaser.GameObjects.Image;
  kind: number;
  x: number;
  y: number;
  /** Quanto ainda está deitado depois de alguém passar. */
  bent: number;
  frame: number;
}

/** Capim que balança com o vento e se deita quando o Paulinho passa. */
export class GrassField {
  private readonly tufts: Tuft[] = [];

  constructor(scene: Phaser.Scene, room: RoomData, theme: GrassTheme) {
    room.tiles.forEach((row, ty) =>
      [...row].forEach((_, tx) => {
        if (isSolid(room, tx, ty) || !isSolid(room, tx, ty + 1)) return;
        // Conta fixa por posição: o capim é sempre igual, mas não parece repetido.
        const size = (tx * 37 + ty * 17 + ((tx * tx) % 11)) % 5;
        if (size > 3) return;
        const sunny = patches(tx / 7, ty, 7) > 0.42;
        const pick = size + (sunny ? 0 : GRASS_KINDS / 2);
        const { x, y } = tileToWorld({ x: tx, y: ty });
        // Os tufos altos ficam atrás do personagem; os baixos, na frente dos pés.
        const image = scene.add
          .image(x, y, grassTexture(theme))
          .setOrigin(GRASS_FRAME.originX / GRASS_FRAME.width, GRASS_FRAME.originY / GRASS_FRAME.height)
          .setDepth(6);
        this.tufts.push({ image, kind: pick, x, y, bent: 0, frame: -1 });
      }),
    );
  }

  update(wind: Wind, left: number, right: number, player: { x: number; y: number }, dt: number): void {
    const radius = sceneryConfig.grass.touchRadius;
    for (const tuft of this.tufts) {
      const visible = tuft.x > left - 16 && tuft.x < right + 16;
      tuft.image.setVisible(visible);
      if (!visible) continue;
      const distance = tuft.x - player.x;
      tuft.bent *= Math.exp(-5 * dt);
      if (Math.abs(distance) < radius && Math.abs(player.y - tuft.y) < 6) {
        const push = (1 - Math.abs(distance) / radius) * (distance < 0 ? -1 : 1);
        if (Math.abs(push) > Math.abs(tuft.bent)) tuft.bent = push;
      }
      const frame = swayFrame(wind.sway(tuft.x, 5.5) * (1 - Math.abs(tuft.bent)) + tuft.bent * 1.3, GRASS_SWAYS);
      if (frame === tuft.frame) continue;
      tuft.frame = frame;
      tuft.image.setFrame(`${tuft.kind}-${frame}`);
    }
  }
}
