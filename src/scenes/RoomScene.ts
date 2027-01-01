import Phaser from 'phaser';
import { FixedStepper, STEP_SECONDS } from '../core/FixedStepper';
import { GameCamera } from '../core/GameCamera';
import { CombatSystem } from '../core/combat/CombatSystem';
import { combatConfig, playerConfig } from '../data';
import { AshMotes } from '../effects/AshMotes';
import { CombatEffects } from '../effects/CombatEffects';
import { MovementEffects } from '../effects/MovementEffects';
import { createEnemy, type SpawnedEnemy } from '../enemies/createEnemy';
import { Projectiles } from '../enemies/projectiles/Projectiles';
import { ProjectilesView } from '../enemies/projectiles/ProjectilesView';
import { Pack } from '../enemies/shared/Pack';
import { ACTIONS, type Action } from '../input/actions';
import { Player } from '../player/Player';
import type { PhysicsBody } from '../player/PlayerMotor';
import { PlayerView } from '../player/PlayerView';
import type { Services } from '../services';
import { CameraRig } from '../world/CameraRig';
import { Exploration } from '../world/Exploration';
import { GroundShadows } from '../world/GroundShadows';
import { createPlaceholderTextures } from '../world/placeholderTextures';
import { isSolidAt, roomPixelSize, tileToWorld, type DoorData, type RoomData } from '../world/roomData';
import { RoomProps } from '../world/RoomProps';
import { buildRoom } from '../world/RoomView';
import { LivingScenery } from '../world/scenery/LivingScenery';

const FADE_MS = 160;
/** Tempo para ver a queda antes de recomeçar. */
const DEATH_MS = 1100;
/** Ações que já fazem alguma coisa. A tela só mostra botões que funcionam. */
const ENABLED_ACTIONS: readonly Action[] = [
  'left',
  'right',
  'jump',
  'dash',
  'attack',
  'parry',
  'dimensional',
  'heal',
  'map',
  'pause',
];
/** Tempo que um toque em "Usar" fica guardado. */
const USE_BUFFER = 0.15;

/** A sala em que o jogador está. Trocar de sala reinicia esta cena com outros dados. */
export class RoomScene extends Phaser.Scene {
  static readonly KEY = 'room';
  private room!: RoomData;
  private player!: Player;
  private playerView!: PlayerView;
  private body!: Phaser.Physics.Arcade.Body;
  private enemies: (SpawnedEnemy & { data: RoomData['enemies'][number] })[] = [];
  private exploration!: Exploration;
  private props!: RoomProps;
  private motes!: AshMotes;
  private canUse = false;
  private projectiles!: Projectiles;
  private projectilesView!: ProjectilesView;
  private bossHealth: number | null | undefined;
  private camera!: GameCamera;
  private shadows!: GroundShadows;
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
    this.camera = GameCamera.install(this);
    this.scenery = new LivingScenery(this, this.room, bus);
    const ground = buildRoom(this, this.room);
    this.props = new RoomProps(this, this.room, state, bus);
    this.exploration = new Exploration(this.room, entry, state, vitals, bus);
    this.canUse = false;

    const createBody = (x: number, y: number, width: number, height: number) => {
      const zone = this.add.zone(x, y - height / 2, width, height);
      this.physics.add.existing(zone);
      this.physics.add.collider(zone, ground);
      const body = zone.body as Phaser.Physics.Arcade.Body;
      return body.setAllowGravity(false);
    };
    this.body = createBody(entry.x, entry.y, playerConfig.body.width, playerConfig.body.height);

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
    const solidAt = (x: number, y: number) => isSolidAt(this.room, x, y);
    this.projectiles = new Projectiles(system, bus, solidAt);
    const shared = {
      system,
      bus,
      player: this.player,
      projectiles: this.projectiles,
      pack: new Pack(),
      solidAt,
      random: Math.random,
      sees: (x: number, y: number) => this.cameras.main.worldView.contains(x, y),
      // Inimigos não saem pelas portas.
      createBody: (x: number, y: number, width: number, height: number) =>
        this.adaptBody(createBody(x, y, width, height).setCollideWorldBounds(true)),
    };
    const size = roomPixelSize(this.room);
    this.physics.world.setBounds(0, 0, size.width, size.height);
    this.enemies = this.room.enemies
      // Minichefe vencido não volta.
      .filter(({ once }) => !once || !state.hasFlag(once))
      .map((data, index, all) => ({
        data,
        ...createEnemy(
          data.kind,
          this,
          { ...shared, ...tileToWorld(data) },
          all.slice(0, index).filter((other) => other.kind === data.kind).length,
        ),
      }));
    this.projectilesView = new ProjectilesView(this, this.projectiles);
    this.shadows = new GroundShadows(this, this.room);
    this.effects = new CombatEffects(this, bus, solidAt);
    this.movement = new MovementEffects(this, this.player, bus);
    this.motes = new AshMotes(this, bus);
    this.hitStop = 0;
    this.bossHealth = undefined;
    this.playerView = new PlayerView(this, this.player, bus);
    this.previous = this.feet();

    this.rig = new CameraRig(this.camera, size);
    this.rig.snapTo(this.previous.x, this.previous.y, this.player.facing);
    this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);

    this.physics.world.createDebugGraphic();
    this.showHitboxes(this.hitboxesVisible);
    this.listen();
    this.announceActions();
    vitals.announce();
    router.position = this.previous;
    bus.emit('ashes:changed', { amount: state.progress.ashes, gained: 0 });
    bus.emit('hint:show', { text: null });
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
    const actorAlpha = this.hitStop > 0 ? 1 : alpha;
    for (const { view } of this.enemies) view.render(actorDt, actorAlpha);
    this.projectilesView.render(actorDt, actorAlpha);
    const actors = this.enemies.map(({ enemy }) => enemy);
    this.shadows.render([
      { x, y, width: 34 },
      ...actors.map(({ x, y, hurtbox }) => ({ x, y, width: hurtbox.width * 1.7 + 8 })),
    ]);
    this.effects.drip(actors, actorDt);
    this.effects.render(dt);
    this.movement.render(actorDt);
    this.motes.render(actorDt, { x, y });
    this.props.render(dt);
    this.rig.follow(x, y, this.player.facing, dt, this.effects.shakeOffset);
    this.scenery.update({ x, y }, dt);
    this.announceBoss();
    this.services.bus.emit('debug:stats', {
      fps: this.game.loop.actualFps,
      state: this.player.state,
      invulnerable: this.player.isInvulnerable,
      x: now.x,
      y: now.y,
      enemies: this.enemies.length,
      room: this.room.id,
    });
  }

  /** A barra grande do chefe só existe enquanto ele está na sala. */
  private announceBoss(): void {
    const boss = this.enemies.find(({ enemy }) => enemy.bossName)?.enemy;
    const health = boss ? boss.health.current / boss.health.max : null;
    if (health === this.bossHealth) return;
    this.bossHealth = health;
    this.services.bus.emit('boss:vitals', { name: boss?.bossName ?? '', health });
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
    this.projectiles.fixedUpdate(STEP_SECONDS);
    this.clearFallen();
    this.physics.world.update(0, STEP_SECONDS * 1000);
    this.physics.world.postUpdate();
    const door = this.services.router.doorAt(this.room, this.body.center.x, this.body.center.y) ?? this.explore();
    if (door) this.leave(door);
  }

  /** Tudo o que não é luta. Devolve a passagem por onde o jogador decidiu sair. */
  private explore(): DoorData | null {
    const { player, exploration } = this;
    const { input, router } = this.services;
    router.position = this.feet();
    for (const { enemy, data } of this.enemies) {
      if (enemy.health.isEmpty) exploration.defeat(data);
      // Quem cai nos espinhos não volta.
      else if (exploration.touchesSpikes(enemy.x, enemy.y, 0)) {
        enemy.takeHit({ amount: enemy.health.max, posture: 0, critical: false, strength: 'heavy', direction: 1 });
      }
    }
    if (player.state === 'dead') return null;
    if (exploration.touchesSpikes(player.x, player.y, playerConfig.body.width / 2 - 2)) {
      player.touchSpikes();
      const { x, y } = exploration.safe;
      this.body.reset(x, y - this.body.halfHeight);
      this.previous = { x, y };
      return null;
    }
    exploration.update(player);
    const target = exploration.target(player);
    if (this.canUse !== (target !== null)) {
      this.canUse = target !== null;
      this.announceActions();
    }
    if (!target || !input.wasPressedWithin('interact', USE_BUFFER)) return null;
    input.consume('interact');
    return target.use();
  }

  /** Tira da sala quem já se desfez. */
  private clearFallen(): void {
    if (!this.enemies.some(({ enemy }) => enemy.isGone)) return;
    for (const { enemy, view } of this.enemies) if (enemy.isGone) view.destroy();
    this.enemies = this.enemies.filter(({ enemy }) => !enemy.isGone);
  }

  private leave(door: DoorData): void {
    this.leaving = true;
    this.cameras.main.fadeOut(FADE_MS, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.services.bus.emit('room:change', { roomId: door.to.room, doorId: door.to.door });
      this.scene.restart();
    });
  }

  /** Volta ao último altar e deixa as cinzas onde caiu. Nas salas de teste, só recomeça. */
  private restartAfterDeath(): void {
    this.time.delayedCall(DEATH_MS, () => {
      this.leaving = true;
      this.cameras.main.fadeOut(FADE_MS, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        const { state, vitals } = this.services;
        if (this.room.map) state.die(this.exploration.safe);
        vitals.reset();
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
      this.camera.fit(this);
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
      bus.on('enemy:died', ({ ashes }) => this.exploration.collect(ashes)),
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
      this.motes.destroy();
      this.props.destroy();
      for (const { view } of this.enemies) view.destroy();
    });
  }

  private showHitboxes(visible: boolean): void {
    this.hitboxesVisible = visible;
    this.physics.world.drawDebug = visible;
    this.physics.world.debugGraphic.clear().setDepth(100);
  }

  private announceActions(): void {
    const ready = this.canUse ? [...ENABLED_ACTIONS, 'interact' as const] : ENABLED_ACTIONS;
    this.services.bus.emit('input:enabled', { actions: this.allButtonsVisible ? ACTIONS : ready });
  }
}
