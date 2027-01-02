// Ponto único de leitura dos números do jogo. Tudo é validado ao abrir.
import { ACTIONS } from '../input/actions';
import artifactsJson from './artifacts.json';
import audioJson from './audio.json';
import blessingsJson from './blessings.json';
import bowsJson from './bows.json';
import cameraJson from './camera.json';
import combatJson from './combat.json';
import bonesJson from './enemies/bones.json';
import butcherJson from './enemies/butcher.json';
import houndJson from './enemies/hound.json';
import widowJson from './enemies/widow.json';
import batJson from './enemies/bat.json';
import minotaurJson from './enemies/minotaur.json';
import werewolfJson from './enemies/werewolf.json';
import wormJson from './enemies/worm.json';
import bellRingerJson from './enemies/bellRinger.json';
import hereticJson from './enemies/heretic.json';
import impJson from './enemies/imp.json';
import projectilesJson from './enemies/projectiles.json';
import shieldBearerJson from './enemies/shieldBearer.json';
import trainingDummyJson from './enemies/trainingDummy.json';
import beelzebubJson from './enemies/beelzebub.json';
import bossTalksJson from './bossTalks.json';
import dialoguesJson from './dialogues.json';
import effectsJson from './effects.json';
import heroesJson from './heroes.json';
import merchantJson from './merchant.json';
import playerJson from './player.json';
import playerViewJson from './playerView.json';
import { bool, list, nullable, num, obj, oneOf, str, type Parsed } from './schema';
import sceneryJson from './scenery.json';
import ringsJson from './rings.json';
import swordsJson from './swords.json';
import titleJson from './title.json';
import touchJson from './touch.json';
import worldsJson from './worlds.json';

const playerSchema = obj({
  runSpeed: num(1),
  groundAcceleration: num(1),
  airAcceleration: num(1),
  jumpHeight: num(1),
  /** Folga em pixels para subir com segurança em uma borda da altura exata do pulo. */
  jumpClearance: num(0, 8),
  timeToApex: num(0.05),
  fallGravityMultiplier: num(0.1),
  maxFallSpeed: num(1),
  softLandingSpeed: num(0),
  /** Soltar o botão antes disto ainda faz um pulinho mínimo, para toques rápidos não falharem. */
  minJumpTime: num(0),
  /** Quanto sobra da velocidade de subida ao soltar o botão. */
  jumpCutMultiplier: num(0, 1),
  doubleJumpHeight: num(1),
  /** O segundo pulo completa o que faltou no primeiro, subindo no máximo isto. */
  doubleJumpMaxRise: num(1),
  coyoteTime: num(0),
  /** Segundo toque atrasado: se ele vier até este tempo depois de pousar, ainda vale como pulo duplo. */
  lateJumpTime: num(0),
  inputBuffer: num(0),
  /** A recarga conta a partir do começo do dash. */
  dash: obj({ distance: num(1), duration: num(0.01), invulnerability: num(0), cooldown: num(0) }),
  body: obj({ width: num(1), height: num(1) }),
});

const shake = obj({ time: num(0, 1), pixels: num(0, 12) });
const effectsSchema = obj({
  flashTime: num(0),
  slashTime: num(0.01),
  numberTime: num(0.01),
  numberRise: num(0),
  riftTime: num(0.01),
  riftShift: num(0),
  riftHeight: num(1),
  /** Quanto o cenário escurece durante o Corte Dimensional. */
  riftDarkness: num(0, 1),
  numberScale: num(1, 6),
  criticalNumberScale: num(1, 6),
  maxParticles: num(1, 300),
  /** Gotas por tipo de golpe e limites do que fica na tela. */
  blood: obj({
    light: num(0),
    heavy: num(0),
    dimensional: num(0),
    execution: num(0),
    player: num(0),
    death: num(0),
    gibs: num(0),
    maxDrops: num(1, 300),
    maxStains: num(1, 400),
    maxGibs: num(1, 80),
    /** Abaixo desta parte da vida o inimigo aparece ferido e pinga. */
    woundedAt: num(0, 1),
    dripEvery: num(0.02),
  }),
  shake: obj({
    light: shake,
    heavy: shake,
    dimensional: shake,
    execution: shake,
    critical: shake,
    hurt: shake,
    roar: shake,
  }),
});

/** Distância média, em pixels, entre dois enfeites iguais. 0 = não existe neste ambiente. */
const spacing = num(0);
const ambience = obj({
  torch: spacing,
  torchBlue: spacing,
  lantern: spacing,
  candles: spacing,
  chandelier: spacing,
  chain: spacing,
  cage: spacing,
  hanged: spacing,
  banner: spacing,
  bannerBlue: spacing,
  spider: spacing,
  bat: spacing,
  rat: spacing,
  ghost: spacing,
  deadHand: spacing,
  eyes: spacing,
  drip: spacing,
  bubble: spacing,
  corpse: spacing,
  guts: spacing,
  impaled: spacing,
  tentacle: spacing,
  gore: spacing,
  skullpile: spacing,
  mushroom: spacing,
  waxskull: spacing,
  eyestalk: spacing,
  torchRed: spacing,
  candelabra: spacing,
  crucified: spacing,
  idol: spacing,
  berries: spacing,
  maggots: spacing,
  spiked: spacing,
  roses: spacing,
  tollBell: spacing,
  swarm: spacing,
  ribs: spacing,
  flayed: spacing,
  spikeCage: spacing,
  meatHook: spacing,
  brazier: spacing,
  crystal: spacing,
  geyser: spacing,
  soul: spacing,
});

const scenerySchema = obj({
  /** Força do vento de 0 a 1, segundos entre rajadas e velocidade com que a rajada cruza a tela. */
  wind: obj({ calm: num(0, 1), gust: num(0, 1), gustEvery: num(1), travel: num(1) }),
  grass: obj({ touchRadius: num(1) }),
  leaves: obj({ every: num(0.05), max: num(2, 80) }),
  wisps: num(0, 12),
  crows: obj({ perRoom: num(0, 8), scareDistance: num(1), flock: num(0, 12), flockEvery: num(1) }),
  bellEvery: num(1),
  ambience: obj({
    graveyard: ambience,
    crypt: ambience,
    frost: ambience,
    blood: ambience,
    swamp: ambience,
    waxcave: ambience,
    titans: ambience,
    terrace: ambience,
    belfry: ambience,
    fountain: ambience,
    gate: ambience,
    lava: ambience,
    throne: ambience,
  }),
  /** Relâmpagos do cemitério e do adro: segundos entre eles e força do clarão. */
  storm: obj({ every: num(3), flash: num(0, 0.4) }),
  /** Breu que cerca o Paulinho: tamanho da luz e força da escuridão. */
  gloom: obj({ scale: num(4, 16), strength: num(0, 1), vale: num(0, 1), vomit: num(0, 1), inferno: num(0, 1) }),
});

const animation = obj({ fps: num(0.1), loop: bool() });
const playerViewSchema = obj({
  animations: obj({
    idle: animation,
    run: animation,
    jump: animation,
    apex: animation,
    doubleJump: animation,
    fall: animation,
    land: animation,
    heal: animation,
    turn: animation,
    dash: animation,
    hurt: animation,
    dead: animation,
  }),
  /** Abaixo desta velocidade vertical ele está no topo do pulo. */
  apexSpeed: num(0),
  squashTime: num(0.001),
  jumpStretch: num(0.5, 2),
  landSquash: num(0.5, 2),
  trail: obj({ interval: num(0.005), life: num(0.01), count: num(1, 20), alpha: num(0, 1) }),
});

/** Distâncias em pixels, tempos em segundos. `top` é a altura do topo do golpe em relação aos pés. */
const attack = obj({
  damage: num(0),
  posture: num(0),
  windup: num(0),
  active: num(1 / 60),
  recovery: num(0),
  range: num(1),
  top: num(),
  height: num(1),
  lunge: num(0),
  hitStop: num(0, 0.5),
});

const combatSchema = obj({
  criticalMultiplier: num(1),
  player: obj({
    maxHealth: num(1),
    maxFervor: num(1),
    hurtTime: num(0),
    hurtInvulnerability: num(0),
    hurtPush: obj({ x: num(0), y: num(0) }),
  }),
  sword: obj({
    fervorPerHit: num(0),
    comboWindow: num(0),
    comboBuffer: num(0),
    combo: list(attack),
    air: attack,
  }),
  dimensional: obj({ cost: num(0), interruptRefund: num(0, 1), dashCancelFrom: num(0, 1), attack }),
  healing: obj({ flasks: num(0), amount: num(1), time: num(0.1) }),
  bow: obj({
    windup: num(0),
    active: num(0.01),
    recovery: num(0),
    /** Altura de onde a flecha sai, a partir dos pés. */
    height: num(1),
    /** A mira procura sozinha até esta distância e este ângulo, em radianos. */
    aimRange: num(1),
    aimAngle: num(0, 1.5),
    /** Abertura entre as flechas em leque, em radianos. */
    fan: num(0),
    size: num(1),
    life: num(0.1),
    /** Depois disto a flecha começa a cair. */
    dropAfter: num(0),
    gravity: num(0),
    /** Tempo cravada na pedra. */
    stuckTime: num(0),
    blastRadius: num(1),
  }),
  /** Espinhos tiram vida e devolvem ao último chão seguro. */
  /** Vida máxima a mais, para sempre, de quem acha a relíquia da sala secreta. */
  relic: obj({ health: num(0) }),
  spikes: obj({ damage: num(0) }),
  parry: obj({ window: num(0), recovery: num(0), safeTime: num(0), hitStop: num(0, 0.5) }),
  /** Agarrão. Os momentos (`cutAt`, `fallenAt`, `slams`, `time`) contam desde o começo da cena. */
  grab: obj({
    reach: num(1),
    behindReach: num(0),
    /** Onde o inimigo fica, para a cabeça cair na mão do Paulinho. */
    distance: num(1),
    walkSpeed: num(1),
    /** Conta a partir do fim da cena. */
    cooldown: num(0),
    safeTime: num(0),
    missTime: num(0.05),
    cutAt: num(0.05),
    fallenAt: num(0.1),
    slams: list(num(0.1)),
    time: num(0.1),
  }),
  execution: obj({ reach: num(1), attack }),
});

const trainingDummySchema = obj({
  maxHealth: num(1),
  maxPosture: num(1),
  postureRecovery: num(0),
  postureDelay: num(0),
  healDelay: num(0),
  stunTime: num(0),
  brokenTime: num(0),
  fallenTime: num(0),
  body: obj({ width: num(1), height: num(1) }),
  attackDelay: num(0),
  attackDistance: num(0),
  attack,
});

/** Números que todo inimigo que anda e luta precisa ter. */
const enemyBase = {
  maxHealth: num(1),
  maxPosture: num(1),
  postureRecovery: num(0),
  postureDelay: num(0),
  hurtTime: num(0),
  /** Tempo atordoado depois de ter um golpe aparado. */
  parriedTime: num(0),
  brokenTime: num(0),
  dyingTime: num(0),
  /** Tamanho do estrago ao morrer. */
  gore: num(0, 3),
  /** Cinzas e moedas que deixa ao morrer. */
  ashes: num(0),
  coins: num(0),
  /** Recuo ao levar um golpe. */
  push: num(0),
  gravity: num(1),
  body: obj({ width: num(1), height: num(1) }),
  walkSpeed: num(0),
  /** Pausa sorteada entre um ataque e outro. */
  rest: obj({ min: num(0), max: num(0) }),
};

const impSchema = obj({
  ...enemyBase,
  flySpeed: num(1),
  /** No máximo 56 px, para um pulo simples alcançar (5 px são do balanço). */
  /** De onde sai a bola de fogo, a partir dos pés. */
  shotFrom: obj({ x: num(-60, 60), y: num(-90, 0) }),
  flyHeight: num(1, 51),
  farDistance: num(1),
  farTime: num(0),
  /** Distância que mantém enquanto espera a vez. */
  ring: obj({ near: num(0), far: num(1) }),
  planTime: num(0.1),
  punch: attack,
  secondPunchChance: num(0, 1),
  secondPunchWindup: num(0),
  laughTime: num(0),
  scareTime: num(0),
  spit: obj({
    windup: num(0),
    recovery: num(0),
    cooldown: num(0),
    minDistance: num(0),
    maxDistance: num(1),
    chance: num(0, 1),
  }),
  /** Três bolas de fogo em leque. `chance` é a parte dos tiros que vira leque. */
  volley: obj({ chance: num(0, 1), windup: num(0), recovery: num(0), shots: num(1, 5), spread: num(0, 1) }),
  /** Colunas que nascem embaixo do jogador e seguem para onde ele foge. */
  pyre: obj({
    chance: num(0, 1),
    windup: num(0),
    recovery: num(0),
    damage: num(0),
    count: num(1, 5),
    spacing: num(20),
    every: num(0),
  }),
  /** Salta e esmaga. Só no chão, com o jogador entre `near` e `far`. */
  smash: attack,
  smashJump: obj({ chance: num(0, 1), near: num(0), far: num(1), time: num(0.1), maxSpeed: num(1) }),
  /** Gira a arma avançando. */
  spin: attack,
  spinMove: obj({ chance: num(0, 1), speed: num(0), distance: num(1) }),
  dive: attack,
  diveSpeed: num(1),
  diveDistance: num(1),
  missStun: num(0),
});

const shieldBearerSchema = obj({
  ...enemyBase,
  sightDistance: num(1),
  turnTime: num(0),
  attackDistance: num(1),
  thrust: attack,
  /** A segunda estocada da sequência. */
  secondThrust: obj({ chance: num(0, 1), windup: num(0) }),
  /** Investida com o escudo na frente. Na parede ou na beirada, perde o equilíbrio. */
  bash: attack,
  bashRun: obj({ chance: num(0, 1), near: num(0), far: num(1), speed: num(1), crashStun: num(0) }),
});

const bellRingerSchema = obj({
  ...enemyBase,
  /** Espera parado até o Paulinho chegar a esta distância. A entrada, sem contar o filme, leva `time`. null = já começa lutando. */
  dormant: nullable(obj({ distance: num(1), time: num(0.1) })),
  nearDistance: num(1),
  hammer: attack,
  quake: attack,
  /** Segundos no ar antes de cravar os punhos no chão. */
  quakeFlight: num(0.1),
  /** O soco no fim da corrida. */
  charge: attack,
  chargeRun: obj({ windup: num(0), time: num(0.1), speed: num(1) }),
  /** Tempo tonto depois de bater na parede. */
  crashStun: num(0),
  /** Com menos vida do que `below`, ele ruge e luta mais rápido. */
  rage: obj({ below: num(0, 1), restScale: num(0, 1), walkScale: num(1), roarTime: num(0.1) }),
  rake: attack,
  /** As garras seguintes da mesma sequência. */
  rakeNext: obj({ windup: num(0), hits: num(1), rageHits: num(1) }),
  leap: attack,
  leapFlight: obj({ time: num(0.1), maxSpeed: num(1) }),
  geyser: obj({
    windup: num(0),
    active: num(0.1),
    recovery: num(0),
    count: num(1),
    rageCount: num(1),
    /** Distância entre as colunas: no meio delas cabe o Paulinho. */
    spacing: num(20),
    every: num(0),
  }),
  /** Corrida até o Paulinho caído, para a cena da morte. */
  devour: obj({ speed: num(1), reach: num(1), maxTime: num(0.1) }),
});

/** Um golpe de um monstro do Vale. `name` é também o nome da animação. */
const fiendMoveShape = {
  name: str(),
  kind: oneOf(['strike', 'cast', 'pounce', 'rush', 'burrow', 'swoop', 'vanish', 'sweep', 'plunge']),
  /** Distâncias do Paulinho em que ele serve. */
  near: num(0),
  far: num(1),
  /** Quanto maior, mais vezes é sorteado. */
  weight: num(0.1),
  attack,
  /** Onde a brasa de aviso brilha, a partir dos pés. */
  ember: obj({ x: num(), y: num() }),
  /** Treme o chão ao acertar. */
  slams: bool(),
  /** Acerta os dois lados. */
  around: bool(),
  combo: nullable(obj({ hits: num(2), windup: num(0) })),
  /** Solta uma onda para cada lado, a esta distância. */
  quake: nullable(obj({ from: num() })),
  shots: nullable(
    obj({ count: num(1), spread: num(0), look: oneOf(['skull', 'acid', 'fly', 'gore']), x: num(), y: num() }),
  ),
  /** Fila de colunas de ácido para a frente. */
  spout: nullable(obj({ count: num(1), from: num(), spacing: num(20), every: num(0), damage: num(0) })),
  speed: num(0),
  /** Salto e mergulho: tempo no ar. Investida: tempo tonto na parede. Debaixo da terra: tempo de perseguição. */
  time: num(0),
  /** Salto e mergulho: parte do voo em que as garras descem e começam a machucar. 0 = o voo inteiro. */
  strikesAt: num(0, 1),
};
const fiendMove = obj(fiendMoveShape);

const fiendShape = {
  ...enemyBase,
  /** Distância que procura manter. */
  keep: num(0),
  /** Golpes comuns não o interrompem. */
  steady: bool(),
  /** Voa: altura dos pés acima do chão do Paulinho, velocidade de subida e tempo de uma batida de asas. null = anda. */
  flight: nullable(obj({ height: num(0), climb: num(1), beat: num(0.1) })),
  /** Começa trancado e acorda a esta distância. */
  dormant: nullable(obj({ distance: num(1), time: num(0.1) })),
  /** Agarrão: parte da vida em que a barra amarela enche e ele cede, e as medidas do corpo para a cena (core/combat/grabScript.ts). */
  grab: obj({
    below: num(0, 1),
    head: obj({ x: num(), y: num() }),
    lay: num(),
    raise: num(),
    thick: num(0),
    belly: num(0),
  }),
};
const fiendSchema = obj({ ...fiendShape, moves: list(fiendMove) });

/** Golpe da chefe do Vale: tudo o que os monstros fazem, e mais o ácido. */
const widowMove = obj({
  ...fiendMoveShape,
  /** Só depois de perder metade da vida. */
  fury: bool(),
  /** Puxa o Paulinho para perto, com esta velocidade. 0 = empurra, como os outros. */
  pull: num(0),
  /** Gotas que caem do teto em volta do Paulinho. */
  rain: nullable(obj({ count: num(1), gap: num(10), every: num(0), damage: num(0) })),
  /** Arrastando-se, deixa uma poça a cada tantos pixels. 0 = não deixa. */
  trail: num(0),
});
const widowSchema = obj({
  ...fiendShape,
  moves: list(widowMove),
  rage: obj({ below: num(0, 1), restScale: num(0, 1), roarTime: num(0.1) }),
  /** Corrida até o Paulinho caído, para a cena da morte. */
  devour: obj({ speed: num(1), reach: num(1), maxTime: num(0.1) }),
});

/** Golpe do Belzebu: tudo o que os monstros fazem, e mais o que se repete durante o golpe. */
const beelzebubMove = obj({
  ...fiendMoveShape,
  /** Só com a fúria acesa. */
  fury: bool(),
  /** Quantas vezes o golpe solta o que tem, espalhadas pelo tempo dele. */
  beats: num(1),
  /** Quanto a mira balança de um tiro para o outro, em radianos. */
  sway: num(0),
  /** Coluna de sangue embaixo do Paulinho a cada vez; `lead` é quanto ela se adianta para onde ele foge. */
  pyre: nullable(obj({ damage: num(0), lead: num(0) })),
  /** Gotas de sangue que caem do teto em volta dele, a cada vez. */
  rain: nullable(obj({ count: num(1), gap: num(10), every: num(0), damage: num(0) })),
  /** Quantas vezes atravessa a arena. Com fúria, uma a mais. */
  passes: num(1),
});
const beelzebubForm = obj({
  ...fiendShape,
  moves: list(beelzebubMove),
  rage: obj({ below: num(0, 1), restScale: num(0, 1), roarTime: num(0.1) }),
  /** Chega até o Paulinho caído, para a cena da morte. */
  devour: obj({ speed: num(1), reach: num(1), maxTime: num(0.1) }),
  /**
   * A transformação. Com a vida em `below` nada mais o fere: ele fala em `speakAt`, passa o filme em `filmAt`, começa a mudar em `startAt`, leva `time`,
   * e a mosca rompe o corpo em `burstAt`, empurrando o Paulinho com a força `push`. null = já é a última forma.
   */
  change: nullable(
    obj({
      below: num(0, 1),
      speakAt: num(0),
      filmAt: num(0),
      startAt: num(0),
      time: num(0.1),
      burstAt: num(0),
      push: num(0),
    }),
  ),
});
const beelzebubSchema = obj({ man: beelzebubForm, fly: beelzebubForm });

const shot = obj({
  speed: num(1),
  damage: num(0),
  size: num(1),
  life: num(0.1),
  /** Depois de aparado, volta assim. */
  returnSpeed: num(1),
  returnDamage: num(0),
  /** Persegue o Paulinho: quanto consegue virar, em radianos por segundo. 0 = linha reta. */
  homing: num(0),
});
const projectilesSchema = obj({
  fireball: shot,
  skull: shot,
  acid: shot,
  /** Mosca e sangue do Belzebu. */
  fly: shot,
  gore: shot,
  /** Coluna de sangue que sai do chão. `warning` é o tempo de aviso. */
  geyser: obj({ damage: num(0), width: num(1), height: num(1), warning: num(0), life: num(0.05) }),
  shockwave: obj({ speed: num(1), damage: num(0), width: num(1), height: num(1), life: num(0.1) }),
  /** Poça de ácido: espalha, fica e queima de novo a cada `every` segundos. */
  puddle: obj({
    damage: num(0),
    width: num(1),
    height: num(1),
    spread: num(0.01),
    life: num(0.1),
    every: num(0.1),
  }),
  /** Gota que cai do teto: avisa no chão e cai desta altura. */
  drop: obj({ size: num(1), height: num(1), warning: num(0), gravity: num(1) }),
});

const touchSchema = obj({
  opacity: num(0, 1),
  hitAreaScale: num(1, 2),
  stick: obj({
    restX: num(0),
    restY: num(0),
    radius: num(20),
    knobSize: num(20),
    deadZone: num(0),
    zoneWidthPercent: num(10, 60),
  }),
  buttons: list(obj({ action: oneOf(ACTIONS), label: str(), right: num(0), bottom: num(0), size: num(44) })),
});

const cameraSchema = obj({
  followTime: num(0.001),
  /** Quanto a câmera mostra a mais na direção em que o jogador olha. */
  lookAhead: num(0),
  lookAheadTime: num(0.001),
  focusOffsetY: num(),
  /** Chão extra mostrado embaixo da sala, para os botões de toque não cobrirem o personagem. */
  bottomMargin: num(0),
  /** Aproximação das cenas do chefe e o quanto o olhar sobe a partir do chão. */
  closeUp: obj({
    devour: num(1),
    /** A Viúva é alta: a câmera chega menos perto e olha mais para cima. */
    melt: num(1),
    meltHeight: num(0),
    bossDeath: num(1),
    grab: num(1, 3),
    bossDeathTime: num(0),
    time: num(0.01),
    height: num(0),
    /** Numa conversa com o chefe, o quanto ele sobe na tela para o painel não o cobrir. */
    talkDrop: num(0),
    /** Enquanto ele acorda ou muda de forma, com os botões ainda na tela. */
    focusDrop: num(0),
  }),
  minViewWidth: num(1),
  maxViewWidth: num(1),
  viewHeight: num(1),
});

/** O quadro vivo da tela de início: a folha com os quadros do GIF do dono. */
const titleSchema = obj({
  frames: num(1),
  columns: num(1),
  width: num(1),
  height: num(1),
  frameMs: num(1),
  /** Tempo para o escuro da abertura sumir. */
  introTime: num(0.1),
  embers: num(0),
});

const heroesSchema = obj({
  list: list(obj({ id: oneOf(['paulinho']), name: str(), short: str(), text: str() })),
  /** Vagas de heróis que ainda vão chegar. */
  soon: num(0),
});

/** O dono da loja e o que ele diz em cada hora. */
const merchantSchema = obj({
  name: str(),
  greet: list(str()),
  swords: list(str()),
  bows: list(str()),
  magic: list(str()),
  poor: list(str()),
  bought: list(str()),
  held: list(str()),
  idle: list(str()),
});

const worldsSchema = list(
  obj({
    id: str(),
    name: str(),
    emblem: oneOf(['blood', 'sulfur', 'fly', 'inferno']),
    /** Mundo cujo chefe final precisa morrer antes. null = sempre aberto. */
    opensAfter: nullable(str()),
    /** Primeira sala. null = o mundo ainda está sendo criado. */
    start: nullable(str()),
  }),
);

export const SWORD_IDS = [
  'shadow',
  'candle',
  'wood',
  'crystal',
  'corn',
  'shell',
  'spider',
  'water',
  'floral',
  'witch',
  'ember',
  'flesh',
  'horn',
  'elemental',
] as const;
export type SwordId = (typeof SWORD_IDS)[number];

export const BOW_IDS = [
  'ebony',
  'fangs',
  'greed',
  'forge',
  'glass',
  'ancient',
  'night',
  'frost',
  'fire',
  'undead',
] as const;
export type BowId = (typeof BOW_IDS)[number];

const bowsSchema = list(
  obj({
    id: oneOf(BOW_IDS),
    name: str(),
    text: str(),
    price: num(1),
    colors: obj({ dark: str(), main: str(), light: str() }),
    damage: num(1),
    posture: num(0),
    /** Segundos entre uma flecha e outra. */
    cooldown: num(0.1),
    speed: num(1),
    arrows: num(1, 7),
    /** Quantos corpos a flecha atravessa. */
    pierce: num(0, 9),
    /** O que `amount` e `time` querem dizer depende do poder (ver weapons/Arrows.ts). */
    power: obj({
      kind: oneOf(['crit', 'pierce', 'greed', 'blast', 'split', 'root', 'poison', 'chill', 'burn', 'haunt']),
      name: str(),
      text: str(),
      amount: num(0),
      time: num(0),
    }),
  }),
);

export const ARTIFACT_IDS = ['heart', 'miser', 'feather', 'claw', 'chalice', 'fang', 'candle', 'crown'] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

const artifactsSchema = obj({
  /** Quantos dá para usar ao mesmo tempo. */
  limit: num(1, 4),
  items: list(
    obj({
      id: oneOf(ARTIFACT_IDS),
      name: str(),
      text: str(),
      effect: str(),
      price: num(1),
      tone: str(),
      amount: num(0),
    }),
  ),
  /** Cura o mesmo que um frasco (`healing.amount`, em combat.json). `carry` é quantas cabem na bolsa. */
  potion: obj({ name: str(), text: str(), effect: str(), price: num(1), carry: num(1), tone: str() }),
});

export const RING_IDS = ['horned', 'widow', 'beelzebub'] as const;
export type RingId = (typeof RING_IDS)[number];

/** Anéis de conquista. Tem o anel quem tem a marca `flag` do chefe no save. */
const ringsSchema = list(
  obj({
    id: oneOf(RING_IDS),
    world: str(),
    flag: str(),
    boss: str(),
    name: str(),
    text: str(),
    /** O que aparece enquanto ele não tem o anel. */
    hunt: str(),
    tone: str(),
  }),
);

const swordsSchema = list(
  obj({
    id: oneOf(SWORD_IDS),
    name: str(),
    text: str(),
    /** Em moedas. 0 = já vem com o Paulinho. */
    price: num(0),
    /** Cores do rastro e das faíscas. */
    colors: obj({ dark: str(), main: str(), light: str() }),
    /** O que solta da lâmina o tempo todo. */
    aura: oneOf([
      'energy',
      'fire',
      'leaf',
      'sparkle',
      'kernel',
      'bubble',
      'web',
      'drop',
      'petal',
      'magic',
      'smoke',
      'blood',
      'dust',
      'duality',
    ]),
    /** Multiplicam os golpes de `sword`, em combat.json. */
    damage: num(0.1, 5),
    posture: num(0.1, 5),
    /** Pixels a mais de alcance. */
    reach: num(0, 40),
    /** Duração dos golpes: menor que 1 = mais rápida. */
    pace: num(0.5, 2),
    /** O que `amount` e `time` querem dizer depende do poder (ver weapons/SwordPowers.ts). */
    power: obj({
      kind: oneOf([
        'none',
        'burn',
        'regen',
        'crit',
        'feast',
        'armor',
        'poison',
        'chill',
        'bloom',
        'hex',
        'blast',
        'leech',
        'ram',
        'duality',
      ]),
      name: str(),
      text: str(),
      amount: num(0),
      time: num(0),
    }),
    /** O custo em fervor é o mesmo para todas: `dimensional.cost`, em combat.json. */
    special: obj({
      name: str(),
      text: str(),
      /** Como os pedaços do golpe se espalham (ver weapons/Specials.ts). */
      pattern: oneOf([
        'rift',
        'homing',
        'spread',
        'row',
        'bounce',
        'bite',
        'legs',
        'runner',
        'storm',
        'meteors',
        'reach',
        'nova',
      ]),
      pose: oneOf(['rift', 'slam', 'raise', 'thrust', 'sweep', 'stand']),
      windup: num(0),
      recovery: num(0),
      /** Dano e postura de cada acerto. */
      damage: num(0),
      posture: num(0),
      /** Quantos pedaços, distância entre eles e segundos entre um e outro. */
      count: num(1, 12),
      spacing: num(0),
      every: num(0),
      life: num(0.05),
      width: num(1),
      height: num(1),
      speed: num(0),
      /** Momentos em que cada pedaço acerta, contados desde que ele nasce. */
      beats: list(num(0)),
      /** Segundos que o inimigo comum fica preso. */
      stun: num(0),
    }),
  }),
);

const audioSchema = obj({
  masterVolume: num(0, 1),
  sounds: list(
    obj({
      id: str(),
      file: nullable(str()),
      wave: oneOf(['sine', 'square', 'sawtooth', 'triangle', 'noise']),
      from: num(20),
      to: num(20),
      duration: num(0.01),
      gain: num(0, 1),
    }),
  ),
});

export type PlayerConfig = Parsed<typeof playerSchema>;
export type AttackConfig = Parsed<typeof attack>;
export type CombatConfig = Parsed<typeof combatSchema>;
export type TrainingDummyConfig = Parsed<typeof trainingDummySchema>;
export type ImpConfig = Parsed<typeof impSchema>;
export type ShieldBearerConfig = Parsed<typeof shieldBearerSchema>;
export type BellRingerConfig = Parsed<typeof bellRingerSchema>;
export type FiendConfig = Parsed<typeof fiendSchema>;
export type WidowConfig = Parsed<typeof widowSchema>;
export type BeelzebubConfig = Parsed<typeof beelzebubForm>;
export type FiendMove = FiendConfig['moves'][number];
export type ProjectilesConfig = Parsed<typeof projectilesSchema>;
const enemyBaseSchema = obj(enemyBase);
export type EnemyConfig = Parsed<typeof enemyBaseSchema>;
export type TouchConfig = Parsed<typeof touchSchema>;
export type AudioConfig = Parsed<typeof audioSchema>;

/** `amount` é o número da bênção: vida, fervor, parte do dano ou distância entre as almas do rastro. */
const blessingsSchema = list(
  obj({
    id: oneOf(['toll', 'trail', 'mercy', 'agony', 'scar', 'harvest']),
    name: str(),
    text: str(),
    /** O que ela deixa na sala. */
    damage: num(0),
    posture: num(0),
    life: num(0),
    width: num(1),
    height: num(1),
    speed: num(0),
    amount: num(0),
  }),
);

const dialogueLine = obj({ who: oneOf(['ringer', 'hero', 'beelzebub']), text: str() });
/** Conversas da sineira, da mais importante à mais comum (ver world/dialogue.ts). */
const dialoguesSchema = list(
  obj({
    id: str(),
    /** Entre as do mesmo grupo, elas se revezam. */
    group: str(),
    /** Só uma vez na vida. */
    once: bool(),
    /** Marca que precisa existir, e marca que não pode existir. */
    flag: nullable(str()),
    unless: nullable(str()),
    deaths: num(0),
    /** Só logo depois de uma morte por este inimigo ("spikes" = espinhos). */
    killer: nullable(str()),
    lines: list(dialogueLine),
  }),
);

/** O que os chefes falam antes da luta (`meet`) e antes de mudar de forma (`change`). */
const bossTalksSchema = list(
  obj({
    boss: str(),
    scene: oneOf(['meet', 'change']),
    /** A conversa inteira, da primeira vez. As outras são curtas e se revezam a cada volta. */
    first: bool(),
    lines: list(dialogueLine),
  }),
);

export type BlessingConfig = Parsed<typeof blessingsSchema>[number];
export type BlessingId = BlessingConfig['id'];
export type DialogueConfig = Parsed<typeof dialoguesSchema>[number];
export type BossScene = Parsed<typeof bossTalksSchema>[number]['scene'];
export type DialogueLine = Parsed<typeof dialogueLine>;
export type SwordConfig = Parsed<typeof swordsSchema>[number];
export type BowConfig = Parsed<typeof bowsSchema>[number];
export type ArtifactConfig = Parsed<typeof artifactsSchema>['items'][number];
export type RingConfig = Parsed<typeof ringsSchema>[number];
export type HeroConfig = Parsed<typeof heroesSchema>['list'][number];
export type MerchantMood = Exclude<keyof Parsed<typeof merchantSchema>, 'name'>;
export type WorldConfig = Parsed<typeof worldsSchema>[number];

export const playerConfig = playerSchema(playerJson, 'player');
export const playerViewConfig = playerViewSchema(playerViewJson, 'playerView');
export const effectsConfig = effectsSchema(effectsJson, 'effects');
export const sceneryConfig = scenerySchema(sceneryJson, 'scenery');
export const blessingsConfig = blessingsSchema(blessingsJson, 'blessings');
export const dialoguesConfig = dialoguesSchema(dialoguesJson, 'dialogues');
export const bossTalksConfig = bossTalksSchema(bossTalksJson, 'bossTalks');
export const swordsConfig = swordsSchema(swordsJson, 'swords');
export const bowsConfig = bowsSchema(bowsJson, 'bows');
export const artifactsConfig = artifactsSchema(artifactsJson, 'artifacts');
export const ringsConfig = ringsSchema(ringsJson, 'rings');
export const combatConfig = combatSchema(combatJson, 'combat');
export const trainingDummyConfig = trainingDummySchema(trainingDummyJson, 'enemies/trainingDummy');
export const impConfig = impSchema(impJson, 'enemies/imp');
/** O herege voador usa as mesmas regras do brutamontes, com outros números. */
export const hereticConfig = impSchema(hereticJson, 'enemies/heretic');
export const shieldBearerConfig = shieldBearerSchema(shieldBearerJson, 'enemies/shieldBearer');
export const bellRingerConfig = bellRingerSchema(bellRingerJson, 'enemies/bellRinger');
export const fiendConfigs = {
  butcher: fiendSchema(butcherJson, 'enemies/butcher'),
  hound: fiendSchema(houndJson, 'enemies/hound'),
  bones: fiendSchema(bonesJson, 'enemies/bones'),
  worm: fiendSchema(wormJson, 'enemies/worm'),
  werewolf: fiendSchema(werewolfJson, 'enemies/werewolf'),
  bat: fiendSchema(batJson, 'enemies/bat'),
  minotaur: fiendSchema(minotaurJson, 'enemies/minotaur'),
} as const;
export const widowConfig = widowSchema(widowJson, 'enemies/widow');
export const beelzebubConfigs = beelzebubSchema(beelzebubJson, 'enemies/beelzebub');
export type FiendKind = keyof typeof fiendConfigs;
export const projectilesConfig = projectilesSchema(projectilesJson, 'enemies/projectiles');
export const touchConfig = touchSchema(touchJson, 'touch');
export const cameraConfig = cameraSchema(cameraJson, 'camera');
export const titleConfig = titleSchema(titleJson, 'title');
export const heroesConfig = heroesSchema(heroesJson, 'heroes');
export const merchantConfig = merchantSchema(merchantJson, 'merchant');
export const worldsConfig = worldsSchema(worldsJson, 'worlds');
export const audioConfig = audioSchema(audioJson, 'audio');
