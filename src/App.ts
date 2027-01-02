import Phaser from 'phaser';
import { STEPS_PER_SECOND } from './core/FixedStepper';
import { viewSize } from './core/viewSize';
import { audioConfig, combatConfig, touchConfig, worldsConfig } from './data';
import { GamepadSource } from './input/GamepadSource';
import { InputManager } from './input/InputManager';
import { KeyboardSource } from './input/KeyboardSource';
import { TouchSource } from './input/TouchSource';
import { FramePacer } from './core/FramePacer';
import { setPixelDensity } from './core/pixelSnap';
import { RoomScene } from './scenes/RoomScene';
import { TitleScene } from './scenes/TitleScene';
import type { Services } from './services';
import { AudioManager } from './services/AudioManager';
import type { ErrorLog } from './services/ErrorLog';
import { EventBus } from './services/EventBus';
import { Haptics } from './services/Haptics';
import { GameState } from './services/GameState';
import { PauseController } from './services/PauseController';
import { RoomRouter } from './services/RoomRouter';
import { SaveManager } from './services/SaveManager';
import { Vitals } from './services/Vitals';
import { Blessings } from './blessings/Blessings';
import { Armory } from './weapons/Armory';
import { UiRoot } from './ui/UiRoot';
import { portalFilm } from './world/bossFilms';
import { rooms, START_ROOM_ID } from './world/roomRegistry';

/** Monta todas as peças e controla o caminho título -> jogo -> título. */
export class App {
  private readonly services: Services;
  private readonly game: Phaser.Game;
  private readonly touch: TouchSource;
  private readonly ui: UiRoot;
  /** Pixels da tela para cada pixel do jogo. Com 2, os inimigos 1,5 vez maiores continuam com pixels quadrados. */
  private resolution = 2;
  /** Aparelho que não dá conta cai para um ritmo regular e, depois, para a resolução simples. */
  private readonly pacer = new FramePacer(() => this.setResolution(1));
  private playing = false;
  private titleOpen = false;
  /** Salas abertas pelo link ou pelo debug são só para teste e não mexem no save. */
  private savingEnabled = true;

  constructor(
    private readonly gameElement: HTMLElement,
    uiElement: HTMLElement,
    params: URLSearchParams,
    errors: ErrorLog,
  ) {
    const bus = new EventBus();
    const input = new InputManager(bus, navigator.maxTouchPoints > 0 ? 'touch' : 'keyboard');
    const state = new GameState(START_ROOM_ID);
    this.services = {
      bus,
      input,
      state,
      errors,
      save: new SaveManager(() => window.localStorage),
      armory: new Armory(state, bus),
      blessings: new Blessings(state, bus),
      vitals: new Vitals(combatConfig, bus, state),
      router: new RoomRouter(rooms, state, bus),
      pause: new PauseController(bus, input),
      audio: new AudioManager(audioConfig, bus),
    };

    // A camada de toque entra antes da interface, para os menus ficarem por cima.
    this.touch = new TouchSource(uiElement, touchConfig, input, bus);
    new Haptics(bus);
    new KeyboardSource(input);
    const gamepad = new GamepadSource(input);
    this.services.audio.unlockOnFirstTouch(window);
    this.ui = new UiRoot(
      uiElement,
      this.services,
      {
        hasSave: () => this.loadSave() !== null,
        savedPlace: () => {
          const progress = this.loadSave();
          return progress && this.services.router.nameOf(progress.roomId);
        },
        savedFlags: () => this.loadSave()?.flags ?? [],
        onContinue: (worldId) => this.continueGame(worldId),
        onNewGame: () => this.newGame(),
        onQuit: () => {
          this.saveGame();
          this.showTitle();
        },
        onTeleport: (roomId) => this.openTestRoom(roomId),
      },
      params.get('debug') === '1',
    );

    bus.on('artifact:worn', () => {
      this.services.vitals.setBonus(state.bonusHealth);
      this.services.vitals.announce();
    });
    for (const event of ['room:entered', 'save:request'] as const) bus.on(event, () => this.saveGame());

    // Espera o quadro acabar: a sala não pode ser fechada no meio do próprio desenho.
    bus.on('portal:crossed', ({ flag, first }) =>
      this.game.events.once(Phaser.Core.Events.POST_STEP, () => this.leaveByPortal(flag, first)),
    );

    if (params.get('res') === '1') this.resolution = 1;
    setPixelDensity(this.resolution);
    this.game = this.createGame();
    this.game.events.on(Phaser.Core.Events.STEP, () => gamepad.poll());
    bus.on('room:entered', () => this.pacer.rest());
    this.watchScreen();
    this.game.events.once(Phaser.Core.Events.READY, () => {
      this.paceFrames();
      const requested = params.get('room');
      if (requested && this.services.router.has(requested)) {
        this.openTestRoom(requested);
        return;
      }
      this.showTitle();
      if (requested) bus.emit('room:unknown', { roomId: requested });
    });
  }

  private createGame(): Phaser.Game {
    return new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.gameElement,
      ...this.canvasSize(),
      backgroundColor: '#0b0e16',
      pixelArt: true,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      // A cena chama a física passo a passo (ver RoomScene.step), sempre a 60 por segundo.
      physics: {
        default: 'arcade',
        arcade: { customUpdate: true, fixedStep: false, fps: STEPS_PER_SECOND, gravity: { x: 0, y: 0 } },
      },
      fps: { smoothStep: false },
      render: { powerPreference: 'high-performance' },
      // Comandos e som são cuidados por InputManager e AudioManager.
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      audio: { noAudio: true },
      banner: false,
      // O Phaser abre sozinho só a primeira cena da lista.
      scene: [
        new TitleScene(() => (this.titleOpen ? this.services.router.currentEntry().room : null)),
        new RoomScene(this.services),
      ],
    });
  }

  private saveGame(): void {
    if (!this.savingEnabled) return;
    const { state, vitals, save } = this.services;
    // No título e caído no chão, a vida que vale é a que já estava guardada.
    if (this.playing && !vitals.health.isEmpty) state.rememberVitals(vitals.health.current, vitals.flasks);
    save.save(state.progress);
  }

  private loadSave() {
    const progress = this.services.save.load();
    // Um save de uma sala que saiu do jogo não pode travar o "Continuar".
    const { router } = this.services;
    return progress && router.has(progress.roomId) && router.has(progress.altarRoomId) ? progress : null;
  }

  private continueGame(worldId: string): void {
    const progress = this.loadSave();
    if (!progress) return this.newGame();
    const { state, router } = this.services;
    state.restore(progress);
    // Trocou de mundo: volta ao último altar de lá ou, na primeira visita, ao começo.
    if (router.worldOf(progress.roomId) !== worldId) {
      const camp = progress.camps.findLast((id) => router.worldOf(id) === worldId);
      const start = worldsConfig.find(({ id }) => id === worldId)?.start;
      if (camp ?? start) state.travel((camp ?? start)!);
    }
    this.savingEnabled = true;
    this.startRoom();
  }

  private newGame(): void {
    this.services.save.clear();
    this.services.state.reset();
    this.savingEnabled = true;
    this.startRoom();
  }

  private openTestRoom(roomId: string): void {
    const saved = this.playing ? null : this.loadSave();
    if (saved) this.services.state.carryArsenal(saved);
    this.savingEnabled = false;
    this.services.state.enterRoom(roomId, null);
    this.startRoom();
  }

  private startRoom(): void {
    const { state, pause, input, vitals } = this.services;
    vitals.setBonus(state.bonusHealth);
    vitals.restore(state.progress.health, state.progress.flasks);
    state.enterRoom(state.progress.roomId, state.progress.doorId);
    pause.set('menu', false);
    pause.set('map', false);
    pause.set('hero', false);
    pause.set('talk', false);
    pause.set('blessing', false);
    input.releaseAll();
    this.playing = true;
    this.game.scene.stop(TitleScene.KEY);
    this.game.scene.stop(RoomScene.KEY);
    this.game.scene.start(RoomScene.KEY);
    this.touch.setActive(true);
    this.ui.show('game');
  }

  private showTitle(): void {
    this.playing = false;
    this.titleOpen = true;
    // A loja e o perfil também abrem no título, com as moedas e as espadas do save.
    const saved = this.loadSave();
    if (saved) this.services.state.restore(saved);
    else this.services.state.reset();
    this.services.vitals.setBonus(this.services.state.bonusHealth);
    this.savingEnabled = saved !== null;
    this.services.pause.set('menu', false);
    this.services.pause.set('hero', false);
    this.touch.setActive(false);
    this.game.scene.stop(RoomScene.KEY);
    this.game.scene.start(TitleScene.KEY);
    this.ui.show('title');
  }

  /**
   * O portal do chefe leva à escolha de mundo. Na primeira vez, as correntes do próximo se quebram.
   * O portal que tem filme mostra tudo sempre, primeiro o filme e depois as correntes.
   */
  private leaveByPortal(flag: string, first: boolean): void {
    const { flags } = this.services.state.progress;
    const saved = this.savingEnabled;
    this.showTitle();
    const note = saved ? null : 'Sala de teste: isto não fica salvo';
    const film = portalFilm(flag);
    this.ui.arriveByPortal(flags, first || film ? flag : null, note, film);
  }

  private canvasSize(): { width: number; height: number } {
    const { width, height } = viewSize(this.gameElement.clientWidth, this.gameElement.clientHeight);
    return { width: width * this.resolution, height: height * this.resolution };
  }

  /** Fica entre o relógio da tela e o jogo: mede os atrasos e, se preciso, pula quadros de modo regular. */
  private paceFrames(): void {
    const { loop } = this.game;
    const play = loop.callback;
    loop.callback = (time: number, delta: number) => {
      const elapsed = this.pacer.tick(delta);
      if (elapsed === null) return;
      if (this.playing && !this.services.pause.paused) this.pacer.watch(elapsed);
      else this.pacer.rest();
      play(time, elapsed);
    };
  }

  private setResolution(value: number): void {
    if (value === this.resolution) return;
    this.resolution = value;
    setPixelDensity(value);
    this.fitCanvas();
  }

  private fitCanvas(): void {
    const { width, height } = this.canvasSize();
    const { scale } = this.game;
    if (width !== scale.width || height !== scale.height) scale.setGameSize(width, height);
    scale.refresh();
  }

  /** Reage a girar o celular, mudar o tamanho da tela e trocar de aplicativo. */
  private watchScreen(): void {
    const { pause, input, audio } = this.services;
    new ResizeObserver(() => this.fitCanvas()).observe(this.gameElement);

    const portrait = window.matchMedia('(orientation: portrait)');
    const checkOrientation = () => pause.set('portrait', portrait.matches);
    portrait.addEventListener('change', checkOrientation);
    checkOrientation();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.playing) {
          pause.set('menu', true);
          this.saveGame();
        }
        audio.suspend();
      } else {
        audio.resume();
      }
    });
    window.addEventListener('blur', () => input.releaseAll());
  }
}
