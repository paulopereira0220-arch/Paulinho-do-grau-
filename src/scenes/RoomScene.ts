import Phaser from 'phaser';
import { FixedStepper, STEP_SECONDS } from '../core/FixedStepper';
import { CombatSystem } from '../core/combat/CombatSystem';
import { combatConfig, playerConfig } from '../data';
import { CombatEffects } from '../effects/CombatEffects';
import { MovementEffects } from '../effects/MovementEffects';
import { createEnemy, type SpawnedEnemy } from '../enemies/createEnemy';
import { ACTIONS, type Action } from '../input/actions';
import { Player } from '../player/Player';
import type { PhysicsBody } from '../player/PlayerMotor';
import { PlayerView } from '../player/PlayerView';
import type { Services } from '../services';
import { CameraRig } from '../world/CameraRig';
import { createPlaceholderTextures } from '../world/placeholderTextures';
import { roomPixelSize, tileToWorld, type DoorData, type RoomData } from '../world/roomData';
import { buildRoom } from '../world/RoomView';
import { LivingScenery } from '../world/scenery/LivingScenery';

const FADE_MS = 160;
/** Tempo para ver a queda antes de recomeçar. */
const DEATH_MS = 1100;
/** Ações que já fazem alguma coisa. A tela só mostra botões que funcionam. */
const ENABLED_ACTIONS: readonly Action[] = ['left', 'right', 'jump', 'dash', 'attack', 'parry', 'dimensional', 'pause'];

/** A sala em que o jogador está. Trocar de sala reinicia esta cena com outros dados. */
export class RoomScene extends Phaser.Scene {
  static readonly KEY = 'room';
  private room!: RoomData;
  private player!: Player;
  private playerView!: PlayerView;
  private body!: Phaser.Physics.Arcade.Body;
  private enemies: SpawnedEnemy[] = [];
  private effects!: CombatEffects;
  private hitStop = 0;
  private movement!: MovementEffects;
  private scenery!: LivingScenery;
  private rig!: CameraRig;
  private stepper!: FixedStepper;
  private previous = { x: 0, y: 0 };
  private leaving = false;
  private hitboxesVisible = false;
  private allButtonsVisible = false;

  constructor(private readonly services: Services) {
    super(RoomScene.KEY);
  }

  create(): void {
    const { bus, input, router, state, vitals } = this.services;
    const entry = router.currentEntry();
    this.room = entry.room;
    this.leaving = false;
    this.stepper = new FixedStepper();
    createPlaceholderTextures(this.textures);
    this.scenery = new LivingScenery(this, this.room, bus);
    const ground = buildRoom(this, this.room);

    const { width, height } = playerConfig.body;
    const zone = this.add.zone(entry.x, entry.y - height / 2, width, height);
    this.physics.add.existing(zone);
    this.body = zone.body as Phaser.Physics.Arcade.Body;
    this.body.setAllowGravity(false);
    this.physics.add.collider(zone, ground);

    const system = new CombatSystem(bus, combatConfig.criticalMultiplier);
    this.player = new Player({
      config: playerConfig,
      combatConfig,
      body: this.adaptBody(this.body),
      input,
      bus,
      abilities: { hasAbility: (id) => this.room.lends.includes(id) || state.hasAbility(id) },
      vitals,
      system,
    });
    this.enemies = this.room.enemies.map(({ kind, ...tile }) =>
      createEnemy(kind, this, { system, bus, player: this.player, ...tileToWorld(tile) }),
    );
    this.effects = new CombatEffects(this, bus);
    this.movement = new MovementEffects(this, this.player, bus);
    this.hitStop = 0;
    this.playerView = new PlayerView(this, this.player, bus);
    this.previous = this.feet();

    const size = roomPixelSize(this.room);
    this.rig = new CameraRig(this.cameras.main, size);
    this.rig.snapTo(this.previous.x, this.previous.y, this.player.facing);
    this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);

    this.physics.world.createDebugGraphic();
    this.showHitboxes(this.hitboxesVisible);
    this.listen();
    this.announceActions();
    vitals.announce();
    bus.emit('room:entered', { roomId: this.room.id, name: this.room.name });
  }

  override update(_time: number, delta: number): void {
    if (this.services.pause.paused) return;
    const alpha = this.leaving ? 1 : this.stepper.advance(delta, () => this.step());
    const dt = Math.min(delta, 100) / 1000;
    const now = this.feet();
    // Desenha entre o passo anterior e o atual: movimento liso também em telas de 90 e 120 Hz.
    const x = Phaser.Math.Linear(this.previous.x, now.x, alpha);
    const y = Phaser.Math.Linear(this.previous.y, now.y, alpha);
    // Na parada do golpe (hit stop) os personagens congelam, mas os efeitos continuam.
    const actorDt = this.hitStop > 0 ? 0 : dt;
    this.playerView.render(x, y, actorDt);
    for (const { view } of this.enemies) view.render(actorDt);
    this.effects.render(dt);
    this.movement.render(actorDt);
    this.rig.follow(x, y, this.player.facing, dt, this.effects.shakeOffset);
    this.scenery.update({ x, y }, dt);
    this.services.bus.emit('debug:stats', {
      fps: this.game.loop.actualFps,
      state: this.player.state,
      invulnerable: this.player.isInvulnerable,
      x: now.x,
      y: now.y,
      room: this.room.id,
    });
  }

  /** Um passo fixo: comandos, lógica e física, sempre nesta ordem. */
  private step(): void {
    if (this.leaving) return;
    this.previous = this.feet();
    if (this.hitStop > 0) {
      this.hitStop -= STEP_SECONDS;
      return;
    }
    this.services.input.tick(STEP_SECONDS);
    this.player.fixedUpdate(STEP_SECONDS);
    for (const { enemy } of this.enemies) enemy.fixedUpdate(STEP_SECONDS);
    this.physics.world.update(0, STEP_SECONDS * 1000);
    this.physics.world.postUpdate();
    const door = this.services.router.doorAt(this.room, this.body.center.x, this.body.center.y);
    if (door) this.leave(door);
  }

  private leave(door: DoorData): void {
    this.leaving = true;
    this.cameras.main.fadeOut(FADE_MS, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.services.bus.emit('room:change', { roomId: door.to.room, doorId: door.to.door });
      this.scene.restart();
    });
  }

  /** Por enquanto, morrer recomeça a sala. O altar chega na Etapa 5. */
  private restartAfterDeath(): void {
    this.time.delayedCall(DEATH_MS, () => {
      this.leaving = true;
      this.cameras.main.fadeOut(FADE_MS, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.services.vitals.reset();
        this.scene.restart();
      });
    });
  }

  private feet(): { x: number; y: number } {
    return { x: this.body.center.x, y: this.body.bottom };
  }

  private adaptBody(body: Phaser.Physics.Arcade.Body): PhysicsBody {
    return {
      get x() {
        return body.center.x;
      },
      get y() {
        return body.bottom;
      },
      get onFloor() {
        return body.blocked.down;
      },
      get onCeiling() {
        return body.blocked.up;
      },
      setVelocity: (x, y) => body.setVelocity(x, y),
    };
  }

  private listen(): void {
    const { bus } = this.services;
    const resize = () => {
      // Refaz só o fundo e a câmera; reiniciar a cena interromperia um pulo no meio.
      this.cameras.main.setSize(this.scale.width, this.scale.height);
      this.scenery.resize();
      const { x, y } = this.feet();
      this.rig.snapTo(x, y, this.player.facing);
      this.scenery.update({ x, y }, 0);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, resize);
    const cancel = [
      bus.on('combat:hit', ({ hitStop }) => (this.hitStop = Math.max(this.hitStop, hitStop))),
      bus.on('combat:parried', () => (this.hitStop = combatConfig.parry.hitStop)),
      bus.on('player:died', () => this.restartAfterDeath()),
      bus.on('debug:hitboxes', ({ visible }) => this.showHitboxes(visible)),
      bus.on('debug:all-buttons', ({ visible }) => {
        this.allButtonsVisible = visible;
        this.announceActions();
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, resize);
      for (const stop of cancel) stop();
      this.playerView.destroy();
      this.effects.destroy();
      this.movement.destroy();
      for (const { view } of this.enemies) view.destroy();
    });
  }

  private showHitboxes(visible: boolean): void {
    this.hitboxesVisible = visible;
    this.physics.world.drawDebug = visible;
    this.physics.world.debugGraphic.clear().setDepth(100);
  }

  private announceActions(): void {
    this.services.bus.emit('input:enabled', { actions: this.allButtonsVisible ? ACTIONS : ENABLED_ACTIONS });
  }
}
