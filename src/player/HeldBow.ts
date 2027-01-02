import type Phaser from 'phaser';
import type { BowConfig } from '../data';
import { ARROW_FRAME, BOW_FRAME, lootFrame, LOOT_TEXTURES } from '../weapons/lootArt';
import type { PlayerAction } from './PlayerCombat';
import { HERO_FRAME } from './sprites/heroArt';

const SCALE = 0.46;
/** A mão esticada, no desenho de perfil, e até onde a outra puxa a corda. */
const HAND = { x: 89, y: 57 } as const;
const PULL = 17;
/** Tempo em que a corda ainda treme depois do tiro. */
const TREMBLE = 3;

export interface BowPlace {
  x: number;
  y: number;
  facing: 1 | -1;
  stretch: number;
  alpha: number;
}

/** O arco na mão do Paulinho, com a corda e a flecha puxada. Só aparece durante o tiro. */
export class HeldBow {
  private readonly bow: Phaser.GameObjects.Image;
  private readonly arrow: Phaser.GameObjects.Image;
  private readonly string: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(scene: Phaser.Scene) {
    const { width, height, grip } = BOW_FRAME;
    this.string = scene.add.graphics().setDepth(10.25);
    this.arrow = scene.add
      .image(0, 0, LOOT_TEXTURES.arrows, 'ebony-0')
      .setOrigin(ARROW_FRAME.tail / ARROW_FRAME.width, 0.5)
      .setDepth(10.3)
      .setVisible(false);
    this.bow = scene.add
      .image(0, 0, LOOT_TEXTURES.bows, 'ebony-0')
      .setOrigin(grip.x / width, grip.y / height)
      .setDepth(10.35)
      .setVisible(false);
  }

  hide(): void {
    this.bow.setVisible(false);
    this.arrow.setVisible(false);
    this.string.clear();
  }

  render(bow: BowConfig | null, action: PlayerAction | null, aim: number, place: BowPlace, dt: number): void {
    if (!bow || action?.name !== 'shoot') return this.hide();
    this.time += dt;
    const { x, y, facing, stretch, alpha } = place;
    const frame = lootFrame(this.time);
    const hand = { x: x + (HAND.x - HERO_FRAME.originX) * facing, y: y + (HAND.y - HERO_FRAME.originY) * stretch };
    const turn = aim * facing;
    this.bow
      .setVisible(true)
      .setFrame(`${bow.id}-${frame}`)
      .setPosition(hand.x, hand.y)
      .setScale(SCALE * facing, SCALE)
      .setRotation(turn)
      .setAlpha(alpha);
    const loaded = action.phase === 'windup';
    // Puxa depressa no começo e segura no fim. Solta, a corda treme e para.
    const pull = loaded
      ? PULL * Math.sin((Math.min(1, action.progress * 1.25) * Math.PI) / 2)
      : action.phase === 'active'
        ? -TREMBLE * (1 - action.progress)
        : Math.sin(action.progress * 26) * TREMBLE * 0.5 * (1 - action.progress);
    /** De um ponto do desenho do arco para a sala. */
    const at = (dx: number, dy: number) => ({
      x: hand.x + (dx * Math.cos(aim) - dy * Math.sin(aim)) * facing,
      y: hand.y + dx * Math.sin(aim) + dy * Math.cos(aim),
    });
    const back = (BOW_FRAME.tip.x - BOW_FRAME.grip.x) * SCALE;
    const reach = (BOW_FRAME.grip.y - BOW_FRAME.tip.y) * SCALE;
    const [top, nock, bottom] = [at(back, -reach), at(back - pull, 0), at(back, reach)];
    this.string
      .clear()
      .lineStyle(1, parseInt(bow.colors.light.slice(1), 16), 0.9 * alpha)
      .lineBetween(top.x, top.y, nock.x, nock.y)
      .lineBetween(nock.x, nock.y, bottom.x, bottom.y);
    this.arrow.setVisible(loaded);
    if (!loaded) return;
    this.arrow
      .setFrame(`${bow.id}-${frame}`)
      .setPosition(nock.x, nock.y)
      .setScale(0.75 * facing, 0.75)
      .setRotation(turn)
      .setAlpha(alpha);
  }

  destroy(): void {
    this.bow.destroy();
    this.arrow.destroy();
    this.string.destroy();
  }
}
