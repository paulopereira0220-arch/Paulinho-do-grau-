import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import {
  bellRingerConfig,
  hereticConfig,
  impConfig,
  projectilesConfig,
  shieldBearerConfig,
  type ImpConfig,
} from '../src/data';
import { BellRinger } from '../src/enemies/bell-ringer/BellRinger';
import type { Enemy, EnemyParts } from '../src/enemies/Enemy';
import { Imp } from '../src/enemies/imp/Imp';
import { ShieldBearer } from '../src/enemies/shield-bearer/ShieldBearer';
import type { Action } from '../src/input/actions';
import { parseRoom, isSolidAt } from '../src/world/roomData';
import { createPlayer, enemyParts, RoomBody } from './helpers';

const FLOOR = 288;
const WIDTH = 60;
const tiles = Array.from({ length: 22 }, (_, y) =>
  y === 0 || y >= 18 ? '#'.repeat(WIDTH) : `#${'.'.repeat(WIDTH - 2)}#`,
);
const blank = { theme: 'crypt', map: null, doors: [], enemies: [], hordes: [], props: [], hints: [], lends: [] };
const room = parseRoom({ ...blank, id: 'X', name: 'x', spawn: { x: 4, y: 17 }, tiles }, 'x');

/** A mesma arena com uma plataforma a 64 px do chão. */
const ledgeRoom = {
  ...room,
  tiles: room.tiles.map((row, y) => (y === 14 ? `${row.slice(0, 18)}#####${row.slice(23)}` : row)),
};

/** Arena fechada com a colisão de verdade. O jogador começa em x = 200, virado para a direita. */
function arena(
  spawn: (parts: EnemyParts) => Enemy[],
  { random = 0.5, sees = true, place = room }: { random?: number; sees?: boolean; place?: typeof room } = {},
) {
  const body = new RoomBody(place, 200, FLOOR);
  const kit = createPlayer(body);
  const { bus, input, player, vitals } = kit;
  const bodies = [body];
  const log: string[] = [];
  const parts = enemyParts(kit, 0, FLOOR, {
    solidAt: (x, y) => isSolidAt(place, x, y),
    random: () => random,
    sees: () => sees,
    createBody: (x, y, width, height) => {
      const enemyBody = new RoomBody(place, x, y, { width, height });
      bodies.push(enemyBody);
      return enemyBody;
    },
  });
  const enemies = spawn(parts);
  bus.on('enemy:shot', () => log.push('tiro'));
  bus.on('combat:blocked', () => log.push('bloqueio'));
  bus.on('combat:hit', ({ target }) => log.push(`acertou ${target}`));
  const step = (times = 1) => {
    for (let i = 0; i < times; i++) {
      input.tick(STEP_SECONDS);
      player.fixedUpdate(STEP_SECONDS);
      for (const enemy of enemies) enemy.fixedUpdate(STEP_SECONDS);
      parts.projectiles.fixedUpdate(STEP_SECONDS);
      for (const each of bodies) each.step();
    }
  };
  const tap = (action: Action) => {
    input.press(action, 'toque');
    step();
    input.release(action, 'toque');
  };
  const until = (condition: () => boolean, seconds = 10) => {
    let steps = 0;
    for (; steps < seconds * 60 && !condition(); steps++) step();
    expect(condition()).toBe(true);
    return steps / 60;
  };
  step(2);
  return { ...kit, body, parts, log, step, tap, until, vitals };
}

const at = (parts: EnemyParts, x: number, y = FLOOR): EnemyParts => ({ ...parts, x, y });

/** Um diabrete só, com a configuração mudada para provocar uma situação. */
function oneImp({ x = 300, flying = false, changes = {} as Partial<ImpConfig>, random = 0.5, sees = true } = {}) {
  let imp!: Imp;
  const world = arena(
    (parts) => [(imp = new Imp({ ...impConfig, ...changes }, at(parts, x, flying ? FLOOR - 48 : FLOOR), flying))],
    { random, sees },
  );
  return { ...world, imp };
}
const neverSpit = { spit: { ...impConfig.spit, chance: 0 } };
const onlyPunch = {
  ...neverSpit,
  smashJump: { ...impConfig.smashJump, chance: 0 },
  spinMove: { ...impConfig.spinMove, chance: 0 },
};
// Longe e com calma, para a recarga do fogo sempre estar pronta quando chega a vez.
const alwaysSpit = {
  spit: { ...impConfig.spit, chance: 1 },
  ring: { near: 120, far: 190 },
  rest: { min: 2.6, max: 2.6 },
};

describe('diabrete de cinza', () => {
  it('avisa por 0,40 s antes do murro e causa 6', () => {
    const { imp, until, vitals } = oneImp({ x: 260, changes: neverSpit });
    const before = vitals.health.current;
    until(() => imp.state === 'punch');
    const warning = until(() => vitals.health.current < before, 1);
    expect(warning).toBeGreaterThanOrEqual(0.38);
    expect(before - vitals.health.current).toBe(6);
    expect(imp.state).toBe('laugh');
  });

  it('avisa por 0,60 s, cospe em linha reta a 110 px/s e causa 8', () => {
    const { imp, until, vitals, parts } = oneImp({ x: 380, changes: alwaysSpit });
    const before = vitals.health.current;
    until(() => imp.state === 'spit');
    expect(until(() => parts.projectiles.active.size > 0, 1)).toBeGreaterThanOrEqual(0.58);
    const [ball] = parts.projectiles.active;
    expect(ball!.velocityX).toBeLessThan(-100);
    expect(ball!.velocityX).toBeGreaterThanOrEqual(-projectilesConfig.fireball.speed);
    until(() => vitals.health.current < before, 4);
    expect(before - vitals.health.current).toBe(8);
    expect(parts.projectiles.active.size).toBe(0);
  });

  it('espera pelo menos 2,5 s entre um tiro e outro', () => {
    const { bus, step, body } = oneImp({ x: 380, changes: alwaysSpit });
    const shots: number[] = [];
    let time = 0;
    bus.on('enemy:shot', () => shots.push(time));
    for (; time < 20; time += STEP_SECONDS) {
      step();
      body.x = 200;
    }
    expect(shots.length).toBeGreaterThan(2);
    for (let i = 1; i < shots.length; i++) expect(shots[i]! - shots[i - 1]!).toBeGreaterThanOrEqual(2.5);
  });

  it('nunca ataca de fora da tela', () => {
    const { imp, step } = oneImp({ x: 260, sees: false });
    for (let i = 0; i < 600; i++) {
      step();
      expect(['prowl', 'hover']).toContain(imp.state);
    }
  });

  it('morre com a sequência de três golpes', () => {
    const { imp, tap, step } = oneImp({ x: 226, changes: { rest: { min: 9, max: 9 } } });
    for (let i = 0; i < 3; i++) {
      tap('attack');
      step(16);
    }
    step(20);
    expect(imp.health.isEmpty).toBe(true);
    step(60);
    expect(imp.isGone).toBe(true);
  });

  it('morre com um Corte Dimensional', () => {
    const { imp, tap, step, vitals } = oneImp({ x: 250, changes: { rest: { min: 9, max: 9 } } });
    vitals.gainFervor(100);
    tap('dimensional');
    step(60);
    expect(imp.health.isEmpty).toBe(true);
  });

  it('voando, fica a no máximo 56 px do chão e ao alcance de um pulo', () => {
    const { imp, step } = oneImp({ x: 320, flying: true, changes: { rest: { min: 99, max: 99 } } });
    for (let i = 0; i < 600; i++) {
      step();
      expect(FLOOR - imp.y).toBeLessThanOrEqual(56);
    }
    expect(FLOOR - imp.y).toBeGreaterThan(30);
  });

  it('levanta voo se o jogador fica longe por 3 s', () => {
    const { imp, step, body } = oneImp({ x: 700, changes: { walkSpeed: 0 } });
    step(170);
    expect(imp.isFlying).toBe(false);
    body.x = 200;
    step(20);
    expect(imp.isFlying).toBe(true);
  });

  it('avisa por 0,50 s, mergulha e acerta quem ficou parado', () => {
    const { imp, until, vitals } = oneImp({ x: 300, flying: true, changes: neverSpit });
    const before = vitals.health.current;
    until(() => imp.state === 'dive');
    expect(until(() => imp.attackPhase === 'active', 1)).toBeGreaterThanOrEqual(0.48);
    until(() => vitals.health.current < before, 2);
    expect(before - vitals.health.current).toBe(6);
  });

  it('se erra o mergulho, fica atordoado no chão por 0,8 s', () => {
    const { imp, until, body } = oneImp({ x: 300, flying: true, changes: neverSpit });
    until(() => imp.state === 'dive' && imp.attackPhase === 'active');
    body.x = 60;
    until(() => imp.state === 'stunned', 2);
    expect(imp.isFlying).toBe(false);
    expect(until(() => imp.state !== 'stunned', 2)).toBeCloseTo(0.8, 1);
  });

  it('voando, contorna a plataforma que está no caminho e nunca atira contra ela', () => {
    let imp!: Imp;
    const { step, parts, body, bus } = arena(
      (all) => [(imp = new Imp({ ...impConfig, rest: { min: 1, max: 1 } }, at(all, 440, FLOOR - 50), true))],
      { place: ledgeRoom },
    );
    bus.on('enemy:shot', () => expect(imp.seesPlayer()).toBe(true));
    let nearest = Infinity;
    for (let i = 0; i < 900; i++) {
      step();
      body.x = 200;
      nearest = Math.min(nearest, Math.abs(imp.x - body.x));
    }
    expect(nearest).toBeLessThan(80);
    expect(parts.solidAt(imp.x, imp.y - 10)).toBe(false);
  });

  it('cai quando é golpeado no ar', () => {
    const { imp, step } = oneImp({ x: 300, flying: true });
    imp.takeHit({ amount: 5, posture: 5, critical: false, strength: 'light', direction: 1 });
    expect(imp.isFlying).toBe(false);
    step(40);
    expect(imp.y).toBe(FLOOR);
  });
});

describe('golpes novos dos brutamontes e hereges', () => {
  const only = (move: 'smash' | 'spin') => ({
    ...neverSpit,
    smashJump: { ...impConfig.smashJump, chance: move === 'smash' ? 1 : 0 },
    spinMove: { ...impConfig.spinMove, chance: move === 'spin' ? 1 : 0 },
  });
  const cast = (move: 'volley' | 'pyre') => ({
    ...alwaysSpit,
    volley: { ...hereticConfig.volley, chance: move === 'volley' ? 1 : 0 },
    pyre: { ...hereticConfig.pyre, chance: move === 'pyre' ? 1 : 0 },
  });

  it('salto esmagador: avisa por 0,5 s, acerta quem fica parado e erra quem sai de baixo', () => {
    for (const flees of [false, true]) {
      const { imp, until, vitals, input } = oneImp({ x: 300, changes: only('smash') });
      until(() => imp.state === 'smash');
      expect(until(() => imp.isAirborne, 2)).toBeGreaterThanOrEqual(0.48);
      if (flees) input.press('left', 'd');
      until(() => imp.state !== 'smash', 3);
      expect(100 - vitals.health.current).toBe(flees ? 0 : impConfig.smash.damage);
    }
  });

  it('só salta se vai cair em chão firme', () => {
    let imp!: Imp;
    const pit = {
      ...room,
      tiles: room.tiles.map((row, y) => (y === 18 || y === 19 ? `${row.slice(0, 11)}...${row.slice(14)}` : row)),
    };
    const { body } = arena((parts) => [(imp = new Imp({ ...impConfig, ...only('smash') }, at(parts, 300), false))], {
      place: pit,
    });
    expect(imp.canSmash()).toBe(false);
    body.x = 160;
    expect(imp.canSmash()).toBe(true);
  });

  it('giro: avisa, avança e acerta uma vez só; o aparo o atordoa', () => {
    const hit = oneImp({ x: 260, changes: only('spin') });
    let hits = 0;
    hit.bus.on('combat:hit', () => hits++);
    hit.until(() => hit.imp.state === 'spin');
    expect(hit.until(() => hits > 0, 2)).toBeGreaterThanOrEqual(0.48);
    hit.until(() => hit.imp.state !== 'spin', 3);
    expect(hits).toBe(1);
    expect(100 - hit.vitals.health.current).toBe(impConfig.spin.damage);

    const parry = oneImp({ x: 260, changes: only('spin') });
    parry.until(() => parry.imp.attackPhase === 'active' && parry.imp.playerDistance < 50);
    parry.tap('parry');
    parry.until(() => parry.imp.state === 'stunned', 0.3);
    expect(parry.imp.attackPhase).toBeNull();
  });

  it('leque: três bolas de fogo em direções diferentes', () => {
    const { until, parts, imp } = oneImp({ x: 380, flying: true, changes: cast('volley') });
    until(() => imp.state === 'volley');
    until(() => parts.projectiles.active.size > 0, 1);
    const speeds = [...parts.projectiles.active].map(({ velocityX }) => Math.round(velocityX));
    expect(speeds).toHaveLength(3);
    expect(new Set(speeds).size).toBe(3);
  });

  it('colunas: a primeira nasce embaixo do jogador; quem sai na direção do herege escapa de todas', () => {
    for (const moves of [false, true]) {
      const { until, parts, imp, input, vitals } = oneImp({ x: 380, flying: true, changes: cast('pyre') });
      until(() => imp.state === 'pyre');
      until(() => parts.projectiles.active.size === impConfig.pyre.count, 1);
      if (moves) input.press('right', 'd');
      until(() => parts.projectiles.active.size === 0, 3);
      expect(100 - vitals.health.current).toBe(moves ? 0 : impConfig.pyre.damage);
    }
  });
});

describe('bola de fogo', () => {
  const shooting = () => {
    const world = oneImp({ x: 380, changes: alwaysSpit });
    world.until(() => world.parts.projectiles.active.size > 0);
    const [ball] = world.parts.projectiles.active;
    return { ...world, ball: ball! };
  };

  it('a espada a destrói', () => {
    const { ball, until, tap, step, vitals, body, parts } = shooting();
    const before = vitals.health.current;
    until(() => ball.x - body.x < 46, 5);
    tap('attack');
    step(12);
    expect(parts.projectiles.active.size).toBe(0);
    expect(vitals.health.current).toBe(before);
  });

  it('o aparo a devolve e mata o diabrete', () => {
    const { ball, until, tap, vitals, body, imp } = shooting();
    const before = vitals.health.current;
    until(() => ball.x - body.x < 26, 5);
    tap('parry');
    until(() => ball.team === 'player', 1);
    until(() => imp.health.isEmpty, 4);
    expect(vitals.health.current).toBe(before);
  });

  it('o Corte Dimensional a apaga', () => {
    const { ball, until, tap, step, vitals, body, parts } = shooting();
    vitals.gainFervor(100);
    until(() => ball.x - body.x < 90, 5);
    tap('dimensional');
    step(30);
    expect(parts.projectiles.active.has(ball)).toBe(false);
  });

  it('some ao bater no cenário', () => {
    const { parts, step } = arena(() => []);
    parts.projectiles.shoot(createPlayer(new RoomBody(room, 300, FLOOR)).player, 300, 200, { x: 300, y: 400 });
    step(60);
    expect(parts.projectiles.active.size).toBe(0);
  });
});

describe('grupo de diabretes', () => {
  it('no máximo 2 atacam ao mesmo tempo e só 1 atira por vez', () => {
    const imps: Imp[] = [];
    const { step, body, vitals } = arena(
      (parts) => {
        for (const [i, x] of [120, 290, 330, 370].entries()) imps.push(new Imp(impConfig, at(parts, x), i % 2 === 0));
        return imps;
      },
      { random: 0.3 },
    );
    let most = 0;
    for (let i = 0; i < 1800; i++) {
      step();
      body.x = 200;
      vitals.health.refill();
      const attacking = imps.filter(({ state }) => ['punch', 'spit', 'dive', 'smash', 'spin'].includes(state));
      most = Math.max(most, attacking.length);
      expect(attacking.length).toBeLessThanOrEqual(2);
      expect(attacking.filter(({ state }) => state === 'spit').length).toBeLessThanOrEqual(1);
    }
    expect(most).toBe(2);
  });

  it('se assusta quando um companheiro cai', () => {
    const imps: Imp[] = [];
    const { step } = arena((parts) => {
      imps.push(new Imp(impConfig, at(parts, 320), false), new Imp(impConfig, at(parts, 360), false));
      return imps;
    });
    step(5);
    imps[0]!.takeHit({ amount: 99, posture: 0, critical: false, strength: 'light', direction: 1 });
    expect(imps[1]!.state).toBe('scared');
  });
});

describe('portador de escudo', () => {
  const setup = (x = 234, changes: Partial<typeof shieldBearerConfig> = {}) => {
    let bearer!: ShieldBearer;
    const world = arena((parts) => [(bearer = new ShieldBearer({ ...shieldBearerConfig, ...changes }, at(parts, x)))]);
    return { ...world, bearer };
  };
  const calm = { rest: { min: 99, max: 99 }, turnTime: 99 };

  it('bloqueia a espada pela frente', () => {
    const { bearer, tap, step, log } = setup(228, calm);
    tap('attack');
    step(20);
    expect(log).toEqual(['bloqueio']);
    expect(bearer.health.current).toBe(50);
  });

  it('leva dano pelas costas', () => {
    const { bearer, tap, step, body } = setup(228, calm);
    step(2);
    body.x = 256;
    // Vira o jogador para a esquerda, na direção das costas dele.
    tap('left');
    tap('attack');
    step(20);
    expect(bearer.health.current).toBeLessThan(50);
  });

  it('o Corte Dimensional ignora o escudo', () => {
    const { bearer, tap, step, vitals } = setup(240, calm);
    vitals.gainFervor(100);
    tap('dimensional');
    step(40);
    expect(bearer.health.isEmpty).toBe(true);
  });

  it('mantém distância para a lança, sem colar no jogador', () => {
    const { bearer, step, body, vitals } = setup(234);
    for (let i = 0; i < 1200; i++) {
      step();
      body.x = 200;
      vitals.health.refill();
    }
    expect(Math.abs(bearer.x - body.x)).toBeGreaterThan(20);
  });

  it('avisa antes da estocada, causa 15, e o aparo abre a guarda', () => {
    const { bearer, until, vitals, tap, step, log } = setup(234);
    const before = vitals.health.current;
    until(() => bearer.state === 'thrust');
    expect(until(() => vitals.health.current < before, 2)).toBeGreaterThanOrEqual(0.5);
    expect(before - vitals.health.current).toBe(15);
    until(() => bearer.state === 'guard', 3);
    until(() => bearer.state === 'thrust', 4);
    step(Math.round(shieldBearerConfig.thrust.windup * 60) - 4);
    tap('parry');
    until(() => bearer.state === 'stunned', 1);
    expect(bearer.isCounterOpen).toBe(true);
    step(20);
    log.length = 0;
    tap('attack');
    step(15);
    expect(log).toContain('acertou enemy');
  });
});

describe('golpes novos do portador de escudo', () => {
  const setup = (x: number, changes: Partial<typeof shieldBearerConfig>) => {
    let bearer!: ShieldBearer;
    const world = arena((parts) => [(bearer = new ShieldBearer({ ...shieldBearerConfig, ...changes }, at(parts, x)))]);
    return { ...world, bearer };
  };
  const bash = { bashRun: { ...shieldBearerConfig.bashRun, chance: 1 } };

  it('investida: avisa, corre e atropela; depois a guarda fica aberta', () => {
    const { bearer, until, vitals, tap } = setup(330, bash);
    until(() => bearer.state === 'bash');
    expect(until(() => bearer.attackPhase === 'active', 2)).toBeGreaterThanOrEqual(0.53);
    until(() => vitals.health.current < 100, 2);
    expect(100 - vitals.health.current).toBe(shieldBearerConfig.bash.damage);
    expect(bearer.attackPhase).toBe('recovery');
    const before = bearer.health.current;
    bearer.takeHit({ amount: 5, posture: 0, critical: false, strength: 'light', direction: 1 });
    expect(bearer.health.current).toBe(before - 5);
    tap('left');
  });

  it('investida que bate na parede o deixa tonto', () => {
    const { bearer, until, body } = setup(140, bash);
    body.x = 30;
    until(() => bearer.state === 'bash');
    until(() => bearer.attackPhase === 'active', 2);
    body.x = 500;
    until(() => bearer.state === 'stunned', 3);
    expect(bearer.attackPhase).toBeNull();
  });

  it('estocada dupla: a segunda vem logo depois e também pode ser aparada', () => {
    const { bearer, until, tap, step, body, vitals } = setup(234, {
      bashRun: { ...shieldBearerConfig.bashRun, chance: 0 },
      secondThrust: { ...shieldBearerConfig.secondThrust, chance: 1 },
    });
    until(() => bearer.state === 'thrust');
    body.x = 60;
    until(() => bearer.thrusts === 2, 2);
    expect(vitals.health.current).toBe(100);
    body.x = bearer.x - 44;
    step(Math.round(shieldBearerConfig.secondThrust.windup * 60) - 4);
    tap('parry');
    until(() => bearer.state === 'stunned', 0.6);
    expect(bearer.attackPhase).toBeNull();
  });
});

describe('aparo', () => {
  it('atordoa o murro do diabrete e a martelada do Sineiro', () => {
    const cases: [(parts: EnemyParts) => Enemy, string][] = [
      [(parts) => new Imp({ ...impConfig, ...onlyPunch }, at(parts, 250), false), 'punch'],
      [(parts) => new BellRinger(bellRingerConfig, at(parts, 245)), 'hammer'],
    ];
    for (const [make, move] of cases) {
      let enemy!: Enemy;
      const { until, tap, step, vitals } = arena((parts) => [(enemy = make(parts))], { random: 0 });
      until(() => enemy.state === move);
      step(move === 'punch' ? 20 : 38);
      tap('parry');
      until(() => enemy.state === 'stunned', 0.3);
      expect(enemy.isCounterOpen).toBe(true);
      expect(vitals.health.current).toBe(100);
    }
  });
});

describe('demônio de chifres', () => {
  const setup = (x: number, random = 0) => {
    let ringer!: BellRinger;
    const world = arena((parts) => [(ringer = new BellRinger(bellRingerConfig, at(parts, x)))], { random });
    return { ...world, ringer };
  };

  it('martelada: avisa por 0,70 s e causa 20', () => {
    const { ringer, until, vitals } = setup(245);
    const before = vitals.health.current;
    until(() => ringer.state === 'hammer');
    expect(until(() => vitals.health.current < before, 2)).toBeGreaterThanOrEqual(0.68);
    expect(before - vitals.health.current).toBe(20);
  });

  it('onda no chão: acerta quem fica parado e passa por baixo de quem pula', () => {
    for (const jumps of [false, true]) {
      const { ringer, until, vitals, parts, body, input, step } = setup(330, 0.99);
      const before = vitals.health.current;
      until(() => ringer.state === 'quake');
      until(() => parts.projectiles.active.size === 2, 2);
      const wave = [...parts.projectiles.active].find(({ velocityX }) => velocityX < 0)!;
      until(() => wave.isGone || wave.x - body.x < 44, 3);
      if (jumps) input.press('jump', 'toque');
      step(36);
      expect(vitals.health.current).toBe(jumps ? before : before - 20);
    }
  });

  it('investida: se bater na parede, fica tonto', () => {
    const { ringer, until, body } = setup(330);
    until(() => ringer.state === 'charge');
    until(() => ringer.attackPhase === 'active', 2);
    body.x = 700;
    until(() => ringer.state === 'stunned', 3);
    expect(ringer.x).toBeLessThan(60);
  });

  it('não é interrompido por golpes comuns e nunca repete o golpe', () => {
    const { ringer, step, vitals, bus } = setup(260);
    step(2);
    ringer.takeHit({ amount: 5, posture: 5, critical: false, strength: 'light', direction: 1 });
    expect(ringer.state).toBe('stalk');
    const moves: string[] = [];
    let last = '';
    bus.on('player:died', () => vitals.health.refill());
    for (let i = 0; i < 1800; i++) {
      step();
      if (ringer.state !== last && ['hammer', 'quake', 'charge', 'rake', 'leap', 'geyser'].includes(ringer.state))
        moves.push(ringer.state);
      last = ringer.state;
    }
    expect(moves.length).toBeGreaterThan(4);
    for (let i = 1; i < moves.length; i++) expect(moves[i]).not.toBe(moves[i - 1]);
  });

  /** Começa já no golpe pedido. */
  const attack = (move: string, x: number, random: number) => {
    const world = setup(x, random);
    world.until(() => world.ringer.state === move);
    return { ...world, before: world.vitals.health.current };
  };

  it('garras: duas seguidas, e quem recua com o dash escapa das duas', () => {
    const hit = attack('rake', 250, 0.3);
    let strikes = 0;
    hit.bus.on('combat:hit', ({ target }) => target === 'player' && strikes++);
    hit.until(() => hit.ringer.state === 'stalk', 4);
    expect(strikes).toBeGreaterThanOrEqual(1);
    const safe = attack('rake', 250, 0.3);
    safe.input.press('left', 'd');
    safe.step(12);
    safe.tap('dash');
    safe.until(() => safe.ringer.state === 'stalk', 4);
    expect(safe.vitals.health.current).toBe(safe.before);
  });

  it('salto: cai em cima de quem fica parado e erra quem corre por baixo', () => {
    const hit = attack('leap', 400, 0.3);
    hit.until(() => hit.ringer.isAirborne, 2);
    hit.until(() => hit.ringer.state === 'stalk', 4);
    expect(hit.before - hit.vitals.health.current).toBe(bellRingerConfig.leap.damage);
    const safe = attack('leap', 400, 0.3);
    safe.until(() => safe.ringer.isAirborne, 2);
    safe.input.press('right', 'd');
    safe.until(() => safe.ringer.state === 'stalk', 4);
    expect(safe.vitals.health.current).toBe(safe.before);
  });

  it('colunas de sangue: avisam antes, ferem quem fica em cima e poupam quem sai para o meio', () => {
    const { geyser } = projectilesConfig;
    const hit = attack('geyser', 420, 0.6);
    hit.until(() => hit.parts.projectiles.active.size > 0, 2);
    expect(hit.until(() => hit.vitals.health.current < hit.before, 2)).toBeGreaterThan(geyser.warning - 0.05);
    expect(hit.before - hit.vitals.health.current).toBe(geyser.damage);
    const safe = attack('geyser', 420, 0.6);
    safe.until(() => safe.parts.projectiles.active.size > 0, 2);
    const target = safe.body.x + bellRingerConfig.geyser.spacing / 2;
    safe.input.press('right', 'd');
    safe.until(() => safe.body.x >= target - 3, 1);
    safe.input.release('right', 'd');
    safe.until(() => safe.parts.projectiles.active.size === 0, 3);
    expect(safe.vitals.health.current).toBe(safe.before);
  });

  it('com metade da vida ruge uma vez e descansa menos', () => {
    const { ringer, until, bus, step, vitals } = setup(400);
    let roars = 0;
    bus.on('enemy:roar', () => roars++);
    bus.on('player:died', () => vitals.health.refill());
    ringer.takeHit({ amount: 250, posture: 0, critical: false, strength: 'light', direction: 1 });
    until(() => ringer.state === 'roar');
    until(() => ringer.state === 'stalk', 2);
    expect(ringer.isEnraged).toBe(true);
    ringer.takeRest();
    expect(ringer.rest).toBeCloseTo(bellRingerConfig.rest.min * bellRingerConfig.rage.restScale);
    step(900);
    expect(roars).toBe(1);
  });

  it('quando mata o Paulinho, vai até ele e o segura; morto, não', () => {
    for (const x of [210, 420]) {
      const { ringer, until, step, body } = setup(x);
      ringer.devour();
      until(() => ringer.holdTime !== null, bellRingerConfig.devour.maxTime + 0.1);
      expect(Math.abs(Math.abs(ringer.x - body.x) - bellRingerConfig.devour.reach)).toBeLessThan(20);
      step(120);
      expect(ringer.state).toBe('devour');
    }
    const { ringer } = setup(300);
    ringer.takeHit({ amount: 999, posture: 0, critical: false, strength: 'light', direction: 1 });
    ringer.devour();
    expect(ringer.state).toBe('dying');
  });
});
