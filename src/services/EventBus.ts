import type { GeyserLook, ShotLook } from '../enemies/projectiles/Projectile';
import type { AfflictionKind } from '../core/combat/Afflictions';
import type { HitStrength, Team } from '../core/combat/CombatSystem';
import type { Action, InputDevice } from '../input/actions';

import type { ArtifactId, BlessingConfig, BlessingId, BossScene, BowId, DialogueLine, RingId, SwordId } from '../data';
import type { PlayerAttackName } from '../player/PlayerCombat';
import type { Waits } from '../player/waits';

interface Place {
  x: number;
  y: number;
}

/** Filmes que passam no meio do jogo (ui/film). */
export type FilmId = 'hornedDemon' | 'widow' | 'metamorphosis' | 'absoluteHell';

/** Todos os eventos do jogo e o que cada um carrega. */
export interface GameEvents {
  'input:pressed': { action: Action };
  'input:device': { device: InputDevice };
  'input:enabled': { actions: readonly Action[] };
  'pause:changed': { paused: boolean };
  'player:jumped': { double: boolean };
  'player:dashed': undefined;
  'player:landed': undefined;
  /** Saiu um golpe: hora de desenhar e fazer barulho, tenha acertado ou não. */
  'player:attack': Place & { name: PlayerAttackName; facing: 1 | -1; range: number };
  /** Tentou usar o Corte Dimensional sem fervor. */
  'player:denied': undefined;
  'player:died': undefined;
  /** Hora do aviso "Paulinho caiu": depois da cena, quando um chefe o mata. */
  'player:fallen': undefined;
  /** Vida do chefe da sala, de 0 a 1. `null` esconde a barra. */
  'boss:vitals': { name: string; health: number | null };
  'player:vitals': {
    health: number;
    maxHealth: number;
    fervor: number;
    maxFervor: number;
    dimensionalCost: number;
    flasks: number;
    /** Poções compradas, usadas depois dos frascos. */
    potions: number;
    maxFlasks: number;
  };
  /** Espera de cada habilidade. Sai a cada passo do jogo. */
  'player:waits': Waits;
  /** Terminou de beber um frasco. */
  'player:healed': Place;
  /** Pisou nos espinhos e sobreviveu. */
  'player:spiked': Place;
  /** Total de cinzas. `gained` é quanto acabou de entrar. */
  'ashes:changed': { amount: number; gained: number };
  /** Total de moedas. `gained` é quanto entrou (ou saiu, se negativo). */
  'coins:changed': { amount: number; gained: number };
  'sword:bought': { id: SwordId };
  'sword:equipped': { id: SwordId };
  'bow:bought': { id: BowId };
  /** null = guardou o arco. */
  'bow:equipped': { id: BowId | null };
  'artifact:bought': { id: ArtifactId };
  'artifact:worn': { id: ArtifactId; on: boolean };
  /** Um artefato acabou de agir. */
  'artifact:stirred': Place & { id: ArtifactId };
  'potion:bought': { count: number };
  'arrow:shot': Place & { bow: BowId; facing: 1 | -1 };
  'arrow:hit': Place & { bow: BowId };
  'arrow:stuck': Place & { bow: BowId };
  'arrow:blast': Place & { bow: BowId };
  /** O chefe deixou cair o anel dele; `won` é quando o anel chega à mão do Paulinho. */
  'ring:dropped': Place & { id: RingId; side: 1 | -1 };
  'ring:won': { id: RingId };
  /** Faltam moedas. */
  'shop:refused': undefined;
  /** Poderes das espadas: o morto explodiu; o Paulinho recuperou vida. */
  'sword:blast': Place;
  'sword:mended': Place;
  /** Golpe especial de uma espada da loja: saiu, um pedaço nasceu, um pedaço acertou a hora, um pedaço acabou. */
  'special:cast': Place & { id: SwordId; facing: 1 | -1 };
  'special:born': Place & { id: SwordId; index: number };
  'special:beat': Place & { id: SwordId; beat: number; facing: 1 | -1 };
  'special:spent': Place & { id: SwordId };
  /** O sino ofereceu três bênçãos; uma foi escolhida; a lista das que valem mudou. */
  'blessing:offered': { shrine: string | null; choices: BlessingConfig[] };
  'blessing:chosen': { id: BlessingId; shrine: string | null };
  'blessings:changed': { active: BlessingConfig[] };
  /** Efeitos na luta: algo ficou na sala, a fenda explodiu, a bênção deu vida ou fervor. */
  'blessing:echo': Place & { id: BlessingId };
  'blessing:burst': Place & { id: BlessingId };
  'blessing:stirred': Place & { id: BlessingId };
  /** A sineira começou a falar. */
  'npc:talk': { lines: DialogueLine[] };
  /** Um pedacinho da fala: é a voz dela ou a dele. */
  'npc:voice': { who: DialogueLine['who'] };
  /** Pegou a relíquia. `health` é a nova vida máxima. */
  'relic:taken': Place & { bonus: number; health: number };
  'altar:used': undefined;
  'lever:pulled': undefined;
  /** As grades da sala do chefe caíram; as grades da sala se abriram. */
  'doors:closed': undefined;
  'doors:opened': undefined;
  /** Tocou em um mundo fechado. */
  'world:refused': undefined;
  /** Escolheu um mundo aberto. */
  'world:entered': undefined;
  /** As correntes de um mundo se esticam, e depois arrebentam. */
  'chains:strained': undefined;
  'chains:broken': undefined;
  /** Um portal se abriu onde o chefe morreu. */
  'portal:opened': Place;
  /** O Paulinho entrou. `flag` é a marca do mundo vencido; `first` diz se acabou de ganhá-la. */
  'portal:entered': Place & { flag: string; first: boolean };
  /** A tela já escureceu: hora de mostrar os mundos. */
  'portal:crossed': { flag: string; first: boolean };
  /** Começou mais uma onda da horda. */
  'horde:wave': { wave: number; total: number };
  /** Um monstro vai sair daqui em instantes, e depois sai. */
  'horde:omen': Place & { seconds: number };
  'horde:birth': Place;
  'horde:won': undefined;
  /** Recado curto no alto da tela. */
  notice: { text: string };
  /** Dica do cenário. null = esconder. */
  /** Começo de uma cena: a interface some e um toque a pula. Acaba ao entrar na sala. */
  'cinema:start': undefined;
  'cinema:skip': undefined;
  'hint:show': { text: string | null };
  /** Hora de gravar o progresso. */
  'save:request': undefined;
  'dimensional:charge': Place & { id: SwordId; facing: 1 | -1; range: number; seconds: number };
  'dimensional:end': undefined;
  'combat:hit': Place & {
    amount: number;
    critical: boolean;
    strength: HitStrength;
    direction: 1 | -1;
    target: Team;
    /** Espirra sangue? O boneco de palha não. */
    bleeds: boolean;
    hitStop: number;
  };
  /** Dano aos poucos, de fogo ou veneno. */
  'combat:ache': Place & { amount: number; kind: AfflictionKind };
  'combat:parried': Place;
  /** O golpe parou em um escudo. */
  'combat:blocked': Place;
  'combat:posture-broken': Place;
  /** `gore` é o tamanho do estrago: 0 = não sangra, 1 = pequeno, 2 = enorme. */
  'enemy:died': Place & { direction: 1 | -1; gore: number; ashes: number; coins: number };
  /** Jato de sangue avulso, das mortes em pedaços. */
  'gore:spray': Place & { direction: 1 | -1; count: number; power: number };
  /** Agarrão: a espada corta as pernas, e depois cada pancada da cara no chão. */
  'grab:cut': Place & { direction: 1 | -1 };
  'grab:slam': Place & { direction: 1 | -1; last: boolean };
  /** Alguma parte do corpo foi arrancada. `size` como em `gore`. */
  'gore:rip': Place & { direction: 1 | -1; size: number };
  'enemy:roar': Place;
  /** Uma coluna de sangue ou de ácido saiu do chão. */
  'enemy:geyser': Place & { look: GeyserLook };
  'enemy:shot': { look: ShotLook };
  /** Zumbido do enxame. */
  'enemy:buzz': undefined;
  /** O chefe vai falar: a sala escolhe as falas. */
  'boss:speak': { boss: string; scene: BossScene };
  /** O filme vai passar daqui a pouco: já pode baixar. */
  'film:prepare': { film: FilmId };
  /** Passa o filme em tela cheia. A luta espera. */
  'film:play': { film: FilmId };
  /** A câmera fica no chefe por este tempo. */
  'boss:focus': { seconds: number };
  'enemy:laugh': undefined;
  /** Pancada que treme o chão. `small` é a dos brutamontes. */
  'enemy:slam': Place & { small?: boolean };
  'projectile:burst': Place & { look: ShotLook };
  /** Um corvo se assustou e levantou voo. */
  'scenery:crow': undefined;
  'room:change': { roomId: string; doorId: string };
  'room:entered': { roomId: string; name: string };
  'room:unknown': { roomId: string };
  'debug:stats': {
    fps: number;
    state: string;
    invulnerable: boolean;
    x: number;
    y: number;
    room: string;
    enemies: number;
  };
  'debug:hitboxes': { visible: boolean };
  'debug:all-buttons': { visible: boolean };
}

type Listener<T> = (payload: T) => void;
type Args<T> = T extends undefined ? [] : [payload: T];

/** Os sistemas conversam por aqui, sem conhecer uns aos outros. */
export class EventBus {
  private readonly listeners = new Map<keyof GameEvents, Set<Listener<never>>>();

  /** Devolve uma função que cancela a inscrição. */
  on<K extends keyof GameEvents>(event: K, listener: Listener<GameEvents[K]>): () => void {
    let group = this.listeners.get(event);
    if (!group) this.listeners.set(event, (group = new Set()));
    group.add(listener as Listener<never>);
    return () => group.delete(listener as Listener<never>);
  }

  emit<K extends keyof GameEvents>(event: K, ...args: Args<GameEvents[K]>): void {
    // Copia a lista: alguém pode se descadastrar durante o aviso.
    for (const listener of [...(this.listeners.get(event) ?? [])]) {
      (listener as Listener<unknown>)(args[0]);
    }
  }
}
