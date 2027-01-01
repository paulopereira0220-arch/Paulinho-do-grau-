import type Phaser from 'phaser';
import { BrokenBody } from '../../effects/BrokenBody';
import { TEXTURES } from '../../world/placeholderTextures';
import type { EnemySprite } from '../SpriteEnemyView';
import { SpriteEnemyView } from '../SpriteEnemyView';
import { demonParts, type DemonPart } from '../sprites/demonParts';
import { ENEMY_ART } from '../sprites/enemyArt';
import type { BellRinger } from './BellRinger';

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

/** O demônio vivo usa o desenho comum. Morto, é despedaçado, cada pedaço com os pixels originais. */
export class DemonView extends SpriteEnemyView {
  private body: BrokenBody<DemonPart> | null = null;
  private clock = 0;
  private nextSpurt = 0;

  constructor(
    private readonly place: Phaser.Scene,
    private readonly demon: BellRinger,
    private readonly look: EnemySprite,
  ) {
    super(place, demon, look, demon.parts);
  }

  override destroy(): void {
    this.body?.destroy();
    super.destroy();
  }

  protected override die(dt: number): void {
    const { demon } = this;
    const { rig, scale } = ENEMY_ART.hornedDemon;
    const { bus, solidAt } = demon.parts;
    if (!this.body) {
      const feet = { x: rig.centerX, y: rig.height };
      this.body = new BrokenBody<DemonPart>(
        this.place,
        TEXTURES.demonParts,
        demonParts(),
        feet,
        scale,
        8,
        bus,
        solidAt,
      );
      bus.emit('enemy:roar', { x: demon.x, y: demon.y });
    }
    this.image.setVisible(false);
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
    body.setAlpha(Math.min(1, Math.max(0, (this.look.dyingTime - clock) / FADE)));
  }
}
