import Phaser from 'phaser';
import type { EventBus } from '../services/EventBus';
import type { GameState } from '../services/GameState';
import type { Blessings } from '../blessings/Blessings';
import { PortalView } from './PortalView';
import { isLocked } from './Locks';
import { RelicView, RingerView, ShrineView, type SacredView } from './SacredViews';
import { TEXTURES } from './placeholderTextures';
import { FLAME_FRAMES, FLAMES, PROP_FRAME, type PropFrame } from './propArt';
import { NestView } from './vale/NestView';
import { LavaPools } from './inferno/LavaPools';
import { ThroneView } from './inferno/ThroneView';
import { FountainView } from './vomit/FountainView';
import {
  isInfernoTheme,
  isValeTheme,
  isVomitTheme,
  TILE_CHARS,
  TILE_SIZE,
  tileToWorld,
  type RoomData,
} from './roomData';
import { snap } from '../core/pixelSnap';

const CANDLE = 0xffd088;
const MOTES = 3;
const BARS_HEIGHT = 4 * TILE_SIZE;

/** Desenho de altares, alavancas, portal, passagens, espinhos, água e cinzas caídas. As regras ficam em Exploration. */
export class RoomProps {
  private readonly switches: { image: Phaser.GameObjects.Image; flag: string | null; off: PropFrame; on: PropFrame }[] =
    [];
  private readonly flames: { image: Phaser.GameObjects.Image; phase: number }[] = [];
  private readonly glows: { image: Phaser.GameObjects.Image; phase: number; alpha: number }[] = [];
  private readonly water: Phaser.GameObjects.TileSprite[] = [];
  private readonly ashes: Phaser.GameObjects.Image[] = [];
  private readonly sacred: SacredView[] = [];
  private readonly nest: NestView[] = [];
  /** Grades de quem ainda tem luta pela frente. */
  private readonly bars: Phaser.GameObjects.Image[] = [];
  /** A peça grande do salão do chefe: a fonte ou o trono. */
  private centerpiece: FountainView | ThroneView | null = null;
  private readonly lava: LavaPools | null;
  private portal: PortalView | null = null;
  private readonly stop: () => void;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: RoomData,
    private readonly state: GameState,
    bus: EventBus,
    blessings: Blessings,
  ) {
    for (const door of room.doors) {
      const foot = tileToWorld({ x: door.area.x, y: door.area.y + door.area.h - 1 });
      if (door.seal && !state.hasFlag(door.seal)) this.addImage(foot, 'seal', 7.8);
      else if (isLocked(room, door, state)) this.bars.push(this.addImage(foot, 'seal', 7.8));
      if (!door.gate) continue;
      const place = tileToWorld({ x: door.area.x + (door.area.w - 1) / 2, y: door.area.y + door.area.h - 1 });
      this.addSwitch(place, door.gate, 'gate-closed', 'gate-open', 2);
    }
    for (const prop of room.props) {
      const place = tileToWorld(prop);
      if (prop.kind === 'portal') {
        if (!prop.needs || state.hasFlag(prop.needs)) this.portal = new PortalView(scene, place.x, place.y, false);
      } else if (prop.kind === 'oldRinger') this.sacred.push(new RingerView(scene, place, state));
      else if (prop.kind === 'shrine')
        this.sacred.push(new ShrineView(scene, place, () => blessings.isSilent(room.id)));
      else if (prop.kind === 'relic')
        this.sacred.push(new RelicView(scene, place, () => !prop.flag || state.hasFlag(prop.flag)));
      else if (prop.kind === 'lever') this.addSwitch(place, prop.flag, 'lever-off', 'lever-on', 4);
      else if (prop.kind === 'fountain') this.centerpiece = new FountainView(scene, place);
      else if (prop.kind === 'throne') this.centerpiece = new ThroneView(scene, place);
      else if (prop.kind === 'cocoon' || prop.kind === 'web' || prop.kind === 'eggs') {
        const width = room.tiles[0]!.length * TILE_SIZE;
        this.nest.push(new NestView(scene, prop.kind, place, this.nest.length, width));
      } else {
        this.addImage(place, prop.kind, 4);
        this.light(place, prop.kind);
      }
    }
    this.lava = room.theme === 'lava' ? new LavaPools(scene, room) : null;
    this.fillTiles();
    this.refresh();
    const cancel = [
      bus.on('lever:pulled', () => this.refresh()),
      bus.on('doors:closed', () => this.dropBars()),
      bus.on('doors:opened', () => this.liftBars()),
      bus.on('portal:opened', ({ x, y }) => (this.portal = new PortalView(scene, x, y, true))),
      bus.on('portal:entered', () => this.portal?.swallow()),
      bus.on('altar:used', () => this.flare()),
      bus.on('ashes:changed', () => this.refresh()),
    ];
    this.stop = () => cancel.forEach((off) => off());
  }

  /** `hero` é onde o Paulinho está. */
  render(dt: number, hero: { x: number; y: number }): void {
    this.time += dt;
    for (const view of this.sacred) view.render(dt, hero);
    for (const view of this.nest) view.render(this.time, hero);
    this.centerpiece?.render(this.time, hero);
    this.lava?.render(this.time);
    for (const { image, phase } of this.flames) image.setFrame(`${Math.floor(this.time * 9 + phase) % FLAME_FRAMES}`);
    for (const glow of this.glows) {
      const flicker = Math.sin(this.time * 7 + glow.phase) * 0.05 + Math.sin(this.time * 19 + glow.phase * 3) * 0.03;
      glow.image.setAlpha(glow.alpha + flicker);
    }
    this.portal?.render(dt);
    for (const sprite of this.water) sprite.tilePositionX = Math.round(this.time * 7);
    const { dropped } = this.state.progress;
    this.ashes.forEach((mote, i) => {
      if (!dropped) return;
      const t = this.time * 1.6 + (i * Math.PI * 2) / MOTES;
      mote.setPosition(snap(dropped.x + Math.sin(t) * 9), snap(dropped.y - 20 + Math.cos(t * 1.3) * 7));
    });
  }

  destroy(): void {
    this.stop();
    for (const view of this.nest) view.destroy();
    this.centerpiece?.destroy();
  }

  private addImage({ x, y }: { x: number; y: number }, frame: PropFrame, depth: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(x, y, TEXTURES.props, frame)
      .setTint(this.room.theme === 'blood' ? 0xd09a90 : 0xffffff)
      .setOrigin(PROP_FRAME.originX / PROP_FRAME.width, PROP_FRAME.originY / PROP_FRAME.height)
      .setDepth(depth);
  }

  private addSwitch(
    place: { x: number; y: number },
    flag: string | null,
    off: PropFrame,
    on: PropFrame,
    depth: number,
  ): void {
    this.switches.push({ image: this.addImage(place, off, depth), flag, off, on });
  }

  private light({ x, y }: { x: number; y: number }, frame: PropFrame): void {
    const spots = FLAMES[frame];
    if (!spots) return;
    spots.forEach(([dx, dy], i) => {
      const image = this.scene.add
        .image(x + dx, y + dy, TEXTURES.flame, '0')
        .setOrigin(0.5, 1)
        .setDepth(7.7);
      this.flames.push({ image, phase: i * 1.7 });
    });
    // O clarão fica por cima do breu: é o que faz o altar chamar de longe.
    const size = frame === 'altar' ? 3.6 : 2.2;
    const image = this.scene.add
      .image(x, y - 26, TEXTURES.glow)
      .setScale(size)
      .setTint(CANDLE)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7.6);
    this.glows.push({ image, phase: x, alpha: 0.34 });
  }

  /** As grades despencam atrás de quem entrou. */
  private dropBars(): void {
    for (const bar of this.bars) {
      const { y } = bar;
      bar.setY(y - BARS_HEIGHT);
      this.scene.tweens.add({ targets: bar, y, duration: 420, delay: 180, ease: 'Bounce.out' });
    }
  }

  /** Acabou a luta: elas sobem e somem. */
  private liftBars(): void {
    for (const bar of this.bars)
      this.scene.tweens.add({
        targets: bar,
        y: bar.y - BARS_HEIGHT,
        alpha: 0,
        duration: 700,
        ease: 'Quad.in',
        onComplete: () => bar.destroy(),
      });
    this.bars.length = 0;
  }

  /** O altar responde com um clarão ao ser usado. */
  private flare(): void {
    for (const { image } of this.glows) {
      const { scale } = image;
      this.scene.tweens.add({ targets: image, scale: scale * 1.7, duration: 260, yoyo: true, ease: 'Sine.out' });
    }
  }

  /** Fundo escuro do buraco, do espinho até a borda. */
  private darken(x: number, y: number): void {
    let top = y;
    while (this.room.tiles[top - 1]?.[x - 1] === TILE_CHARS.solid) top--;
    let end = x;
    while (this.room.tiles[y]![end + 1] === TILE_CHARS.spikes) end++;
    this.scene.add
      .rectangle(x * TILE_SIZE, top * TILE_SIZE, (end - x + 1) * TILE_SIZE, (y - top + 1) * TILE_SIZE, 0x05090b, 0.88)
      .setOrigin(0)
      .setDepth(-1);
  }

  private fillTiles(): void {
    this.room.tiles.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === TILE_CHARS.spikes && !this.lava) {
          if (row[x - 1] !== TILE_CHARS.spikes) this.darken(x, y);
          this.scene.add
            .image(x * TILE_SIZE, y * TILE_SIZE, TEXTURES.spikes)
            .setOrigin(0)
            .setDepth(7.8);
        }
        if (row[x] !== TILE_CHARS.water) continue;
        const start = x;
        while (row[x + 1] === TILE_CHARS.water) x++;
        this.water.push(
          this.scene.add
            .tileSprite(start * TILE_SIZE, (y + 1) * TILE_SIZE - 9, (x - start + 1) * TILE_SIZE, 12, TEXTURES.water)
            .setOrigin(0)
            .setAlpha(0.72)
            .setTint(
              isValeTheme(this.room.theme)
                ? 0xb4ff50
                : isVomitTheme(this.room.theme) || isInfernoTheme(this.room.theme)
                  ? 0xc01810
                  : 0xffffff,
            )
            .setDepth(11),
        );
      }
    });
  }

  private refresh(): void {
    for (const { image, flag, off, on } of this.switches) image.setFrame(flag && this.state.hasFlag(flag) ? on : off);
    const here = this.state.progress.dropped?.roomId === this.room.id;
    if (here && this.ashes.length === 0) {
      for (let i = 0; i < MOTES; i++) {
        this.ashes.push(
          this.scene.add
            .image(0, 0, TEXTURES.glow)
            .setScale(0.34)
            .setTint(0xdfeaf0)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(9),
        );
      }
    }
    for (const mote of this.ashes) mote.setVisible(here);
  }
}
