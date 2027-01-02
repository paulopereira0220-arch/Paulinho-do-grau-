import type Phaser from 'phaser';
import { HitFlash } from '../core/components/HitFlash';
import { combatConfig, effectsConfig, playerViewConfig, type SwordConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import { STARTING_SWORD } from '../services/GameState';
import { createBareHero } from '../weapons/swordArt';
import { smooth } from '../world/cameraMath';
import { TEXTURES } from '../world/placeholderTextures';
import { GrabArm, grabFrame } from './GrabArm';
import type { Player } from './Player';
import type { PlayerAction } from './PlayerCombat';
import { HeldBow } from './HeldBow';
import { HeldSword } from './HeldSword';
import { HERO_ACTIONS, HERO_ANIMATIONS, HERO_FRAME, SPECIAL_POSES } from './sprites/heroArt';
import type { PlayerStateName } from './states/types';
import { snap } from '../core/pixelSnap';

const TRAIL_TINT = 0x8a4cff;
type TimedAnimation = keyof typeof playerViewConfig.animations;
const isTimed = (state: PlayerStateName): state is PlayerStateName & TimedAnimation =>
  state in playerViewConfig.animations;

/** O que mostrar agora: o quadro da folha e quanto o desenho anda em relação aos pés. */
interface Shown {
  frame: number;
  shift: number;
}

/** Cada fase do golpe tem os seus quadros. A preparação chega rápido à pose e segura nela. */
function actionFrame({ name, pose, phase, progress }: PlayerAction): Shown {
  const art = pose ? SPECIAL_POSES[pose] : HERO_ACTIONS[name];
  const frames = art[phase];
  const pace = phase === 'windup' ? Math.sqrt(progress) : progress;
  return { frame: frames[Math.min(frames.length - 1, Math.floor(pace * frames.length))]!, shift: art.shift ?? 0 };
}

/** Só o desenho do jogador. Pode ser trocado por sprites sem mexer na lógica. */
export class PlayerView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly arm: GrabArm;
  private readonly sword: HeldSword;
  private readonly bow: HeldBow;
  /** Desenho com a espada na mão e o sem ela, para quando ele puxa o arco. */
  private sheets = { armed: '', bare: '' };
  private readonly unsubscribe: (() => void)[];
  /** Sombras roxas do dash, sempre as mesmas, reaproveitadas. */
  private readonly trail: { image: Phaser.GameObjects.Image; life: number }[];
  private nextTrail = 0;
  private trailIndex = 0;
  /** 1 = normal; menor que 1 = achatado; maior que 1 = esticado. */
  private stretch = 1;
  private animation: TimedAnimation = 'idle';
  private readonly flash = new HitFlash(effectsConfig.flashTime);
  private blink = 0;
  private landing = false;
  private lastFacing: 1 | -1 = 1;
  private time = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    bus: EventBus,
  ) {
    const create = () =>
      scene.add
        .image(0, 0, TEXTURES.player, '0')
        .setOrigin(HERO_FRAME.originX / HERO_FRAME.width, HERO_FRAME.originY / HERO_FRAME.height);
    this.trail = Array.from({ length: playerViewConfig.trail.count }, () => ({
      image: create().setDepth(9).setTintFill(TRAIL_TINT).setVisible(false),
      life: 0,
    }));
    this.image = create().setDepth(10);
    this.arm = new GrabArm(scene);
    this.sword = new HeldSword(scene, player.sword);
    this.bow = new HeldBow(scene);
    this.equip(player.sword);
    this.unsubscribe = [
      bus.on('sword:equipped', () => this.equip(player.sword)),
      bus.on('bow:equipped', () => this.equip(player.sword)),
      bus.on('player:jumped', () => (this.stretch = playerViewConfig.jumpStretch)),
      bus.on('player:landed', () => {
        this.stretch = playerViewConfig.landSquash;
        this.landing = true;
      }),
      bus.on('combat:hit', ({ target }) => {
        if (target !== 'player') return;
        this.flash.trigger();
        this.blink = combatConfig.player.hurtInvulnerability;
      }),
    ];
  }

  /** Troca a espada: o Paulinho perde a do desenho e segura a nova. */
  private equip(sword: SwordConfig): void {
    const own = sword.id === STARTING_SWORD;
    const texture = own ? TEXTURES.player : createBareHero(this.scene.textures, sword);
    const tint = own ? TRAIL_TINT : parseInt(sword.colors.main.slice(1), 16);
    // Feito agora, e não no primeiro tiro, para não travar no meio da luta.
    this.sheets = { armed: texture, bare: this.player.bow ? createBareHero(this.scene.textures, sword) : texture };
    this.image.setTexture(texture, this.image.frame.name);
    for (const { image } of this.trail) image.setTexture(texture, '0').setTintFill(tint);
    this.sword.equip(sword);
  }

  hide(): void {
    this.image.setVisible(false);
    this.sword.hide();
    this.bow.hide();
    this.arm.hide();
  }

  render(x: number, y: number, dt: number): void {
    const { facing } = this.player;
    this.time += dt;
    this.flash.update(dt);
    this.stretch = smooth(this.stretch, 1, playerViewConfig.squashTime, dt);
    const { frame, shift } = this.pickFrame();
    const alpha = this.blink > 0 && Math.floor(this.blink * 16) % 2 ? 0.35 : 1;
    const place = { x: snap(x) + shift * facing, y: snap(y), facing, stretch: this.stretch };
    const { action } = this.player;
    const shooting = action?.name === 'shoot';
    const sheet = shooting ? this.sheets.bare : this.sheets.armed;
    if (this.image.texture.key !== sheet) this.image.setTexture(sheet);
    this.image
      .setFrame(`${frame}`)
      .setPosition(place.x, place.y)
      .setScale(facing / this.stretch, this.stretch)
      // Depois de levar dano ele pisca: está invencível por um instante.
      .setAlpha(alpha);
    this.blink = Math.max(0, this.blink - dt);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    if (shooting) this.sword.hide();
    else this.sword.render({ ...place, frame, alpha, flash: this.flash.isOn }, dt);
    this.bow.render(this.player.bow, action, this.player.aim, { ...place, alpha }, dt);
    this.arm.render(this.player.grab, x, y, facing);
    this.updateTrail(dt);
  }

  destroy(): void {
    for (const cancel of this.unsubscribe) cancel();
    for (const { image } of this.trail) image.destroy();
    this.arm.destroy();
    this.sword.destroy();
    this.bow.destroy();
    this.image.destroy();
  }

  private pickFrame(): Shown {
    const { action, grab } = this.player;
    if (grab) return grabFrame(grab);
    if (action) return actionFrame(action);
    const name = this.pickAnimation();
    if (name !== this.animation) this.time = 0;
    this.animation = name;
    const { fps, loop } = playerViewConfig.animations[name];
    const art: { frames: readonly number[]; shift?: number } = HERO_ANIMATIONS[name];
    const count = art.frames.length;
    const index = Math.floor(this.time * fps);
    return { frame: art.frames[loop ? index % count : Math.min(index, count - 1)]!, shift: art.shift ?? 0 };
  }

  private pickAnimation(): TimedAnimation {
    const { state, velocityY, facing } = this.player;
    const turned = facing !== this.lastFacing;
    this.lastFacing = facing;
    if (state === 'run') {
      if (turned) this.time = 0;
      return turned || (this.animation === 'turn' && !this.isOver('turn')) ? 'turn' : 'run';
    }
    if (state === 'idle') return this.landing && !this.isOver('land') ? 'land' : this.settleDown();
    this.landing = false;
    if (state === 'doubleJump') return 'doubleJump';
    if (state === 'jump' || state === 'fall') {
      // Termina a pirueta antes de voltar para a queda comum.
      if (this.animation === 'doubleJump' && !this.isOver('doubleJump')) return 'doubleJump';
      if (Math.abs(velocityY) < playerViewConfig.apexSpeed) return 'apex';
      return velocityY < 0 ? 'jump' : 'fall';
    }
    return isTimed(state) ? state : 'idle';
  }

  private settleDown(): TimedAnimation {
    this.landing = false;
    return 'idle';
  }

  private isOver(name: TimedAnimation): boolean {
    if (this.animation !== name) return false;
    return this.time * playerViewConfig.animations[name].fps >= HERO_ANIMATIONS[name].frames.length;
  }

  private updateTrail(dt: number): void {
    const { interval, life, alpha } = playerViewConfig.trail;
    for (const ghost of this.trail) {
      ghost.life = Math.max(0, ghost.life - dt);
      ghost.image.setVisible(ghost.life > 0).setAlpha((ghost.life / life) * alpha);
    }
    this.nextTrail -= dt;
    if (this.player.state !== 'dash' || this.nextTrail > 0) return;
    this.nextTrail = interval;
    const ghost = this.trail[this.trailIndex]!;
    this.trailIndex = (this.trailIndex + 1) % this.trail.length;
    ghost.life = life;
    ghost.image
      .setFrame(this.image.frame.name)
      .setPosition(this.image.x, this.image.y)
      .setScale(this.image.scaleX, this.image.scaleY)
      .setVisible(true)
      .setAlpha(alpha);
  }
}
