import type Phaser from 'phaser';
import type { Player } from '../player/Player';
import type { EventBus } from '../services/EventBus';
import { TEXTURES } from '../world/placeholderTextures';

/** Tempo entre duas pisadas na corrida: meio ciclo da animação. */
const STEP_EVERY = 0.26;

/** Poeira dos pés e fagulhas do pulo duplo. */
export class MovementEffects {
  private readonly dust: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly embers: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly cancel: (() => void)[];
  private nextStep = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly player: Player,
    bus: EventBus,
  ) {
    this.dust = scene.add
      .particles(0, 0, TEXTURES.puff, {
        emitting: false,
        lifespan: { min: 220, max: 420 },
        speedX: { min: -45, max: 45 },
        speedY: { min: -26, max: -4 },
        scale: { start: 1, end: 0.2 },
        alpha: { start: 0.55, end: 0 },
        tint: [0x9fb8a8, 0x7f9a8c],
        maxAliveParticles: 40,
      })
      .setDepth(12);
    this.embers = scene.add
      .particles(0, 0, TEXTURES.spark, {
        emitting: false,
        lifespan: { min: 260, max: 620 },
        speedX: { min: -95, max: 95 },
        speedY: { min: 10, max: 120 },
        scale: { start: 1.2, end: 0 },
        tint: [0xd02a22, 0x7a0f12, 0x1d1a24],
        maxAliveParticles: 40,
      })
      .setDepth(9);
    this.cancel = [
      bus.on('player:jumped', ({ double }) => {
        const { x, y } = player;
        if (double) this.embers.explode(18, x, y - 18);
        else this.dust.explode(6, x, y - 2);
      }),
      bus.on('player:landed', () => this.dust.explode(9, player.x, player.y - 2)),
      bus.on('player:dashed', () => this.dust.explode(6, player.x - player.facing * 8, player.y - 3)),
    ];
  }

  render(dt: number): void {
    if (this.player.state !== 'run') {
      this.nextStep = STEP_EVERY / 2;
      return;
    }
    this.nextStep -= dt;
    if (this.nextStep > 0) return;
    this.nextStep = STEP_EVERY;
    this.dust.emitParticleAt(this.player.x - this.player.facing * 8, this.player.y - 2, 2);
  }

  destroy(): void {
    for (const stop of this.cancel) stop();
  }
}
