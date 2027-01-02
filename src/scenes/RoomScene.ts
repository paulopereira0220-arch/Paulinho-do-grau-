import Phaser from 'phaser';
import { FixedStepper, STEP_SECONDS } from '../core/FixedStepper';
import { GameCamera } from '../core/GameCamera';
import { CombatSystem } from '../core/combat/CombatSystem';
import { cameraConfig, combatConfig, playerConfig, ringsConfig } from '../data';
import { AshMotes } from '../effects/AshMotes';
import { ArrowsView } from '../effects/ArrowsView';
import { BlessingsView } from '../effects/BlessingsView';
import { CoinShower } from '../effects/CoinShower';
import { CombatEffects } from '../effects/CombatEffects';
import { Devouring } from '../effects/Devouring';
import type { DeathScene } from '../effects/deathScene';
import { Feasting } from '../effects/Feasting';
import { Melting } from '../effects/Melting';
import { MovementEffects } from '../effects/MovementEffects';
import { SpecialsView } from '../effects/SpecialsView';
import { RingDrop } from '../effects/RingDrop';
import { Summoning } from '../effects/Summoning';
import type { Enemy, EnemyParts } from '../enemies/Enemy';
import { createEnemy, type SpawnedEnemy } from '../enemies/createEnemy';
import { Projectiles } from '../enemies/projectiles/Projectiles';
import { ProjectilesView } from '../enemies/projectiles/ProjectilesView';
import { Pack } from '../enemies/shared/Pack';
import { ACTIONS, type Action } from '../input/actions';
import { Player } from '../player/Player';
import type { PhysicsBody } from '../player/PlayerMotor';
import { PlayerView } from '../player/PlayerView';
import type { Services } from '../services';
import { smooth } from '../world/cameraMath';
import { filmsNear } from '../world/bossFilms';
import { bossLines } from '../world/bossSpeech';
import { CameraRig } from '../world/CameraRig';
import { Exploration } from '../world/Exploration';
import { Hordes } from '../world/Hordes';
import { clearedFlag, isFoe } from '../world/Locks';
import { GroundShadows } from '../world/GroundShadows';
import { castOf } from '../world/cast';
import { prepareTextures } from '../world/placeholderTextures';
import { rooms } from '../world/roomRegistry';
import { isSolidAt, roomPixelSize, TILE_SIZE, tileToWorld, type DoorData, type RoomData } from '../world/roomData';
import { RoomProps } from '../world/RoomProps';
import { buildRoom } from '../world/RoomView';
import { LivingScenery } from '../world/scenery/LivingScenery';

const FADE_MS = 160;
/** Tempo de ler o nome da sala antes do recado das grades. */
const EXPLAIN_MS = 2200;
/** O portal engole o Paulinho e a tela se apaga. */
const PORTAL_MS = 750;
/** Botões que pulam a cena da morte. */
const SKIP_ACTIONS: readonly Action[] = ['attack', 'jump', 'dash', 'parry', 'dimensional', 'heal'];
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
  'grab',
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
  private enemies: (SpawnedEnemy & { data: RoomData['enemies'][number]; horde: boolean })[] = [];
  /** O que todo inimigo desta sala recebe ao nascer. */
  private enemyParts!: Omit<EnemyParts, 'x' | 'y'>;
  private hordes!: Hordes;
  private summoning!: Summoning;
  private exploration!: Exploration;
  private props!: RoomProps;
  private motes!: AshMotes;
  private coins!: CoinShower;
  private specials!: SpecialsView;
  private blessed!: BlessingsView;
  private arrows!: ArrowsView;
  private rings!: RingDrop;
  private canUse = false;
  private projectiles!: Projectiles;
  private projectilesView!: ProjectilesView;
  private bossHealth: number | null | undefined;
  private camera!: GameCamera;
  private shadows!: GroundShadows;
  private effects!: CombatEffects;
  private hitStop = 0;
  /** O último passo foi de parada: ninguém andou, então não há o que suavizar. */
  private frozen = false;
  /** Cena em que o chefe acaba com o Paulinho. */
  private devouring: DeathScene | null = null;
  private skipCinema = false;
  /** Chefe morrendo: a câmera fica nele por um tempo. */
  private spotlight: { enemy: Enemy; left: number; drop?: number } | null = null;
  private movement!: MovementEffects;
  private scenery!: LivingScenery;
  private rig!: CameraRig;
  private stepper!: FixedStepper;
  private previous = { x: 0, y: 0 };
  private leaving = false;
  private crossing = false;
  private hitboxesVisible = false;
  private allButtonsVisible = false;

  constructor(private readonly services: Services) {
    super(RoomScene.KEY);
  }

  create(): void {
    const { bus, input, router, state, vitals, armory, blessings } = this.services;
    const entry = router.currentEntry();
    this.room = entry.room;
    this.leaving = false;
    this.crossing = false;
    this.stepper = new FixedStepper();
    prepareTextures(this.textures, castOf(this.room, rooms.values()));
    this.camera = GameCamera.install(this);
    this.scenery = new LivingScenery(this, this.room, bus);
    const ground = buildRoom(this, this.room);
    this.props = new RoomProps(this, this.room, state, bus, blessings);
    this.exploration = new Exploration(this.room, entry, state, vitals, bus, blessings);
    this.canUse = false;

    const createBody = (x: number, y: number, width: number, height: number) => {
      const zone = this.add.zone(x, y - height / 2, width, height);
      this.physics.add.existing(zone);
      this.physics.add.collider(zone, ground);
      const body = zone.body as Phaser.Physics.Arcade.Body;
      return body.setAllowGravity(false);
    };
    this.body = createBody(entry.x, entry.y, playerConfig.body.width, playerConfig.body.height);

    // Porta selada é parede, até as grades subirem.
    for (const door of this.room.doors) {
      if (!this.exploration.isSealed(door)) continue;
      const shut = () => this.exploration.isSealed(door);
      const { x, y, w, h } = door.area;
      const wall = this.add.zone(x * TILE_SIZE, y * TILE_SIZE, w * TILE_SIZE, h * TILE_SIZE).setOrigin(0);
      this.physics.add.existing(wall, true);
      this.physics.add.collider(this.body.gameObject, wall, undefined, shut);
    }

    const solidAt = (x: number, y: number) => isSolidAt(this.room, x, y);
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
      sword: () => armory.equipped,
      bow: () => armory.bow,
      worn: (id) => armory.wears(id),
      snuff: () => armory.snuffCandle(),
      loot: (coins) => armory.grant(coins),
      blessed: (id) => blessings.has(id),
      solidAt,
    });
    this.projectiles = new Projectiles(system, bus, solidAt);
    this.enemyParts = {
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
    this.enemies = [];
    for (const data of this.room.enemies) {
      // Minichefe vencido não volta.
      if (!data.once || !state.hasFlag(data.once)) this.addEnemy(data);
    }
    const isCleared = state.hasFlag(clearedFlag(this.room.id));
    const ambushes = this.room.hordes.filter(({ again }) => again || !isCleared);
    this.hordes = new Hordes(ambushes, bus, () => this.exploration.endHorde());
    this.summoning = new Summoning(this, bus);
    this.projectilesView = new ProjectilesView(this, this.projectiles);
    this.shadows = new GroundShadows(this, this.room);
    this.effects = new CombatEffects(this, bus, solidAt);
    this.movement = new MovementEffects(this, this.player, bus);
    this.motes = new AshMotes(this, bus);
    this.coins = new CoinShower(this, bus, solidAt);
    this.specials = new SpecialsView(this, bus, () => this.player.strikes);
    this.blessed = new BlessingsView(this, bus, this.player);
    this.arrows = new ArrowsView(this, bus, () => this.player.arrows);
    this.rings = new RingDrop(this, bus, solidAt);
    this.hitStop = 0;
    this.frozen = false;
    this.devouring = null;
    this.skipCinema = false;
    this.spotlight = null;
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
    armory.announce();
    blessings.announce();
    bus.emit('hint:show', { text: null });
    bus.emit('room:entered', { roomId: this.room.id, name: this.room.name });
    this.exploration.locks.announce();
    for (const film of filmsNear(this.room, rooms, (flag) => state.hasFlag(flag))) bus.emit('film:prepare', { film });
    this.time.delayedCall(EXPLAIN_MS, () => this.exploration.locks.explain());
  }

  private addEnemy(data: RoomData['enemies'][number], horde = false, at = tileToWorld(data)): void {
    // Alterna entre os desenhos do mesmo tipo.
    const variant = this.enemies.filter(({ data: { kind } }) => kind === data.kind).length;
    const parts = { ...this.enemyParts, ...at, kind: data.kind };
    this.enemies.push({ data, horde, ...createEnemy(data.kind, this, parts, variant) });
  }

  override update(_time: number, delta: number): void {
    const { pause } = this.services;
    // Durante uma conversa ninguém anda, mas o fogo, o vento e o chefe continuam se mexendo.
    const talking = pause.onlyTalking;
    if (pause.paused && !talking) return;
    const alpha = this.leaving || talking ? 1 : this.stepper.advance(delta, () => this.step());
    const dt = Math.min(delta, 100) / 1000;
    const now = this.feet();
    // Desenha entre o passo anterior e o atual: movimento liso também em telas de 90 e 120 Hz.
    const actorAlpha = this.hitStop > 0 || this.frozen ? 1 : alpha;
    const x = Phaser.Math.Linear(this.previous.x, now.x, actorAlpha);
    const y = Phaser.Math.Linear(this.previous.y, now.y, actorAlpha);
    // Na parada do golpe (hit stop) os personagens congelam, mas os efeitos continuam.
    const actorDt = this.hitStop > 0 ? 0 : dt;
    if (!this.crossing) this.playerView.render(x, y, talking ? 0 : actorDt);
    this.renderDevouring(actorDt, { x, y });
    for (const { view } of this.enemies) view.render(actorDt, actorAlpha);
    this.projectilesView.render(actorDt, actorAlpha);
    const actors = this.enemies.map(({ enemy }) => enemy);
    this.shadows.render([
      { x, y, width: this.devouring?.hasGrabbed ? 0 : 34 },
      ...actors.map(({ x, y, hurtbox }) => ({ x, y, width: hurtbox.width * 1.7 + 8 })),
    ]);
    this.effects.drip(actors, actorDt);
    this.effects.render(dt);
    this.movement.render(actorDt);
    this.motes.render(actorDt, { x, y });
    this.coins.render(actorDt, { x, y });
    this.specials.render(actorDt, actorAlpha, { x, y, facing: this.player.facing }, actors);
    this.blessed.render(actorDt, actorAlpha, { x, y });
    this.arrows.render(actorDt, actorAlpha, { x, y });
    this.rings.render(dt, { x, y });
    this.props.render(dt, { x, y });
    this.aimCamera(x, y, dt);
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

  /** Segue o Paulinho, menos nas cenas do chefe: aí chega perto. */
  private aimCamera(x: number, y: number, dt: number): void {
    const { closeUp } = cameraConfig;
    const { devouring, spotlight, camera } = this;
    const holder = devouring?.holder;
    const star = holder ?? spotlight?.enemy;
    const captive = this.player.grab?.captive;
    const tall = star && 'finisher' in star;
    // O painel da conversa cobre a parte de baixo: o chefe sobe na tela.
    const drop = this.services.pause.onlyTalking ? closeUp.talkDrop : (!holder && spotlight?.drop) || 0;
    const height = (tall ? closeUp.meltHeight : closeUp.height) - drop;
    const zoom = holder
      ? tall && !devouring?.showsRemains
        ? closeUp.melt
        : closeUp.devour
      : star
        ? closeUp.bossDeath
        : captive
          ? closeUp.grab
          : 1;
    const next = smooth(camera.closeness, zoom, closeUp.time, dt);
    camera.setCloseUp(this, Math.abs(next - zoom) < 0.004 ? zoom : next);
    const { shakeOffset } = this.effects;
    if (holder && devouring?.showsRemains) this.rig.follow(x, y - closeUp.height / 2, 0, dt, shakeOffset);
    else if (holder) this.rig.follow((holder.x + x) / 2, holder.y - height, 0, dt, shakeOffset);
    else if (star) this.rig.follow(star.x, star.y - height, 0, dt, shakeOffset);
    else if (captive) this.rig.follow((captive.x + x) / 2, y - closeUp.height / 2, 0, dt, shakeOffset);
    else this.rig.follow(x, y, this.player.facing, dt, shakeOffset);
    if (!spotlight || this.services.pause.onlyTalking) return;
    spotlight.left -= dt;
    if (spotlight.left <= 0) this.spotlight = null;
  }

  /** A barra grande do chefe só existe enquanto ele está na sala. */
  private announceBoss(): void {
    const boss = this.enemies.find(({ enemy }) => enemy.bossName && !enemy.isAsleep && !enemy.health.isEmpty)?.enemy;
    const health = boss ? boss.health.current / boss.health.max : null;
    if (health === this.bossHealth) return;
    this.bossHealth = health;
    this.services.bus.emit('boss:vitals', { name: boss?.bossName ?? '', health });
  }

  /** Um passo fixo: comandos, lógica e física, sempre nesta ordem. */
  private step(): void {
    if (this.leaving) return;
    this.previous = this.feet();
    this.frozen = this.hitStop > 0;
    if (this.frozen) {
      this.hitStop -= STEP_SECONDS;
      return;
    }
    this.services.input.tick(STEP_SECONDS);
    this.player.fixedUpdate(STEP_SECONDS);
    this.services.bus.emit('player:waits', this.player.waits);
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
    const standing = this.enemies.filter(({ enemy, horde }) => horde && !enemy.health.isEmpty).length;
    for (const born of this.hordes.update(STEP_SECONDS, player, standing)) this.addEnemy({ ...born, once: null }, true);
    const foes = this.enemies.filter(({ enemy, data }) => isFoe(data.kind) && !enemy.health.isEmpty);
    exploration.locks.update(
      player,
      foes.map(({ enemy }) => enemy),
      this.hordes.left,
    );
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
    const gone = this.enemies.filter(({ enemy }) => enemy.isGone);
    this.enemies = this.enemies.filter(({ enemy }) => !enemy.isGone);
    for (const { enemy, view, data, horde } of gone) {
      view.destroy();
      // Segunda forma do chefe: entra no mesmo lugar, e a luta continua.
      if (enemy.heir) this.addEnemy({ ...data, kind: enemy.heir }, horde, { x: enemy.x, y: enemy.y });
      else if (data.once) this.reward(data.once, enemy);
    }
  }

  /** O chefe se desfez: fica o anel dele, e o portal se abre. */
  private reward(flag: string, { x, y }: Enemy): void {
    this.exploration.openPortal(x);
    const ring = ringsConfig.find((one) => one.flag === flag);
    if (ring) this.services.bus.emit('ring:dropped', { id: ring.id, x, y, side: this.player.x < x ? -1 : 1 });
  }

  private leave(door: DoorData): void {
    this.leaving = true;
    this.cameras.main.fadeOut(FADE_MS, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.services.bus.emit('room:change', { roomId: door.to.room, doorId: door.to.door });
      this.scene.restart();
    });
  }

  /** O portal engole o Paulinho. Depois do escuro, quem continua é a escolha de mundo. */
  private crossPortal(flag: string, first: boolean): void {
    this.leaving = this.crossing = true;
    this.playerView.hide();
    this.cameras.main.flash(180, 255, 150, 60);
    this.time.delayedCall(180, () => this.cameras.main.fadeOut(PORTAL_MS - 180, 0, 0, 0));
    this.time.delayedCall(PORTAL_MS, () => this.services.bus.emit('portal:crossed', { flag, first }));
  }

  /** Morto com o chefe vivo, o fim é na mão dele. Nos outros casos, só a queda. */
  private onPlayerDied(): void {
    const boss = this.enemies.find(({ enemy }) => enemy.devour && !enemy.health.isEmpty)?.enemy;
    if (!boss) return this.restartAfterDeath();
    boss.devour?.();
    this.services.bus.emit('cinema:start');
    const solidAt = (x: number, y: number) => isSolidAt(this.room, x, y);
    const Scene = boss.finisher === 'melt' ? Melting : boss.finisher === 'swarm' ? Feasting : Devouring;
    this.devouring = new Scene(this, this.services.bus, boss, solidAt, this.services.armory.equipped);
  }

  private renderDevouring(dt: number, hero: { x: number; y: number }): void {
    const { devouring } = this;
    if (!devouring) return;
    const over = devouring.isOver;
    const pressed = SKIP_ACTIONS.some((action) => this.services.input.wasPressedWithin(action, 0.1));
    devouring.render(dt, hero, pressed || this.skipCinema);
    this.skipCinema = false;
    if (devouring.hasGrabbed) this.playerView.hide();
    if (!over && devouring.isOver) this.restartAfterDeath();
  }

  /** Volta ao último altar e deixa as cinzas onde caiu. Nas salas de teste, só recomeça. */
  private restartAfterDeath(): void {
    this.services.bus.emit('player:fallen');
    this.time.delayedCall(DEATH_MS, () => {
      this.leaving = true;
      this.cameras.main.fadeOut(FADE_MS, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        const { state, vitals } = this.services;
        if (this.room.map) state.die(this.exploration.safe, this.player.lastFoe);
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
      bus.on('grab:cut', () => (this.hitStop = combatConfig.execution.attack.hitStop)),
      bus.on('grab:slam', ({ last }) => (this.hitStop = last ? combatConfig.execution.attack.hitStop : 0.05)),
      bus.on('combat:parried', () => (this.hitStop = combatConfig.parry.hitStop)),
      bus.on('player:died', () => this.onPlayerDied()),
      bus.on('enemy:died', ({ ashes, coins }) => {
        this.exploration.collect(ashes);
        this.services.armory.reward(coins);
        const boss = this.enemies.find(({ enemy }) => enemy.bossName && enemy.state === 'dying')?.enemy;
        if (boss) this.spotlight ??= { enemy: boss, left: cameraConfig.closeUp.bossDeathTime };
      }),
      bus.on('boss:focus', ({ seconds }) => {
        const boss = this.enemies.find(({ enemy }) => enemy.bossName)?.enemy;
        if (boss) this.spotlight = { enemy: boss, left: seconds, drop: cameraConfig.closeUp.focusDrop };
      }),
      bus.on('boss:speak', ({ boss, scene }) => {
        const lines = bossLines(this.services.state, boss, scene, this.room.map !== null);
        bus.emit('npc:talk', { lines });
      }),
      bus.on('bow:equipped', () => this.announceActions()),
      bus.on('portal:entered', ({ flag, first }) => this.crossPortal(flag, first)),
      bus.on('cinema:skip', () => (this.skipCinema = true)),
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
      this.coins.destroy();
      this.specials.destroy();
      this.blessed.destroy();
      this.arrows.destroy();
      this.rings.destroy();
      this.player.destroy();
      this.props.destroy();
      this.summoning.destroy();
      for (const { view } of this.enemies) view.destroy();
    });
  }

  private showHitboxes(visible: boolean): void {
    this.hitboxesVisible = visible;
    this.physics.world.drawDebug = visible;
    this.physics.world.debugGraphic.clear().setDepth(100);
  }

  private announceActions(): void {
    const ready = [...ENABLED_ACTIONS];
    if (this.services.armory.bow) ready.push('shoot');
    if (this.canUse) ready.push('interact');
    this.services.bus.emit('input:enabled', { actions: this.allButtonsVisible ? ACTIONS : ready });
  }
}
