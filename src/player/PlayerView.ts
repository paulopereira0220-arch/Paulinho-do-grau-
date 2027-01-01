import type Phaser from 'phaser';
import { HitFlash } from '../core/components/HitFlash';
import { combatConfig, effectsConfig, playerViewConfig } from '../data';
import type { EventBus } from '../services/EventBus';
import { smooth } from '../world/cameraMath';
import { playerFrame, TEXTURES } from '../world/placeholderTextures';
import { HERO_FRAME } from './heroArtist';
import { HERO_POSES, PHASE_FRAMES } from './heroPoses';
import type { Player } from './Player';
import type { PlayerAction } from './PlayerCombat';
import type { PlayerStateName } from './states/types';

const TRAIL_TINT = 0xd02a22;
type TimedAnimation = keyof typeof playerViewConfig.animations;
const isTimed = (state: PlayerStateName): state is PlayerStateName & TimedAnimation =>
  state in playerViewConfig.animations;

/** Cada fase do golpe tem os seus quadros. A preparação chega rápido à pose e segura nela. */
function actionFrame({ phase, progress }: PlayerAction): number {
  const { windup, active } = PHASE_FRAMES;
  const first = { windup: 0, active: windup, recovery: windup + active }[phase];
  const pace = phase === 'windup' ? Math.sqrt(progress) : progress;
  return first + Math.min(PHASE_FRAMES[phase] - 1, Math.floor(pace * PHASE_FRAMES[phase]));
}

/** Só o desenho do jogador. Pode ser trocado por sprites sem mexer na lógica. */
export class PlayerView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly unsubscribe: (() => void)[];
  /** Sombras vermelhas do dash, sempre as mesmas, reaproveitadas. */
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
    scene: Phaser.Scene,
    private readonly player: Player,
    bus: EventBus,
  ) {
    const create = () =>
      scene.add
        .image(0, 0, TEXTURES.player, playerFrame('idle', 0))
        .setOrigin(HERO_FRAME.originX / HERO_FRAME.width, HERO_FRAME.originY / HERO_FRAME.height);
    this.trail = Array.from({ length: playerViewConfig.trail.count }, () => ({
      image: create().setDepth(9).setTintFill(TRAIL_TINT).setVisible(false),
      life: 0,
    }));
    this.image = create().setDepth(10);
    this.unsubscribe = [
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

  hide(): void {
    this.image.setVisible(false);
  }

  render(x: number, y: number, dt: number): void {
    const { facing } = this.player;
    this.time += dt;
    this.flash.update(dt);
    this.stretch = smooth(this.stretch, 1, playerViewConfig.squashTime, dt);
    this.image
      .setFrame(this.frameName())
      .setPosition(Math.round(x), Math.round(y))
      .setScale(facing / this.stretch, this.stretch)
      // Depois de levar dano ele pisca: está invencível por um instante.
      .setAlpha(this.blink > 0 && Math.floor(this.blink * 16) % 2 ? 0.35 : 1);
    this.blink = Math.max(0, this.blink - dt);
    if (this.flash.isOn) this.image.setTintFill(0xffffff);
    else this.image.clearTint();
    this.updateTrail(dt);
  }

  destroy(): void {
    for (const cancel of this.unsubscribe) cancel();
    for (const { image } of this.trail) image.destroy();
    this.image.destroy();
  }

  private frameName(): string {
    const { action } = this.player;
    if (action) return playerFrame(action.name, actionFrame(action));
    const name = this.pickAnimation();
    if (name !== this.animation) this.time = 0;
    this.animation = name;
    const { fps, loop } = playerViewConfig.animations[name];
    const count = HERO_POSES[name].length;
    const frame = Math.floor(this.time * fps);
    return playerFrame(name, loop ? frame % count : Math.min(frame, count - 1));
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
      // Termina a batida de asas antes de voltar para a queda comum.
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
    return this.time * playerViewConfig.animations[name].fps >= HERO_POSES[name].length;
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
