import { describe, expect, it } from 'vitest';
import { drawBlessings } from '../src/blessings/blessingList';
import { Blessings } from '../src/blessings/Blessings';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import type { AttackConfig, BlessingConfig, BlessingId } from '../src/data';
import { blessingsConfig, combatConfig, dialoguesConfig, shieldBearerConfig, impConfig } from '../src/data';
import { Imp } from '../src/enemies/imp/Imp';
import { ShieldBearer } from '../src/enemies/shield-bearer/ShieldBearer';
import { EventBus } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { SaveManager } from '../src/services/SaveManager';
import { Vitals } from '../src/services/Vitals';
import { hasNews, nextDialogue, talk } from '../src/world/dialogue';
import { ENEMY_KINDS, tileToWorld } from '../src/world/roomData';
import { Exploration } from '../src/world/Exploration';
import { rooms } from '../src/world/roomRegistry';
import { createPlayer, enemyParts, FakeBody, memoryStorage } from './helpers';

/** Um Paulinho com as bênçãos pedidas e um inimigo parado na frente. */
function arena(ids: readonly BlessingId[], distance = 40) {
  const body = new FakeBody();
  const world = createPlayer(body, [], { blessed: (id) => ids.includes(id) });
  const foe = new Imp(impConfig, { ...enemyParts(world, distance, 0), kind: 'imp' }, false);
  foe.health.resize(1000);
  foe.health.refill();
  /** O inimigo não se mexe: o que se mede aqui é só o dano. */
  const run = (seconds: number, alive = false) => {
    for (let t = 0; t < seconds; t += STEP_SECONDS) {
      world.input.tick(STEP_SECONDS);
      world.player.fixedUpdate(STEP_SECONDS);
      if (alive) foe.fixedUpdate(STEP_SECONDS);
      body.step();
    }
  };
  const press = (action: 'attack' | 'dash' | 'dimensional') => {
    world.input.press(action, 'toque');
    run(STEP_SECONDS);
    world.input.release(action, 'toque');
  };
  const lost = () => 1000 - foe.health.current;
  return { ...world, body, foe, run, press, lost };
}
const number = (id: BlessingId): BlessingConfig => blessingsConfig.find((item) => item.id === id)!;
const strike = (damage: number): AttackConfig => ({
  ...{ damage, posture: 0, windup: 0, active: 1, recovery: 0, range: 20, top: -30, height: 30, lunge: 0, hitStop: 0 },
});

describe('sorteio das bênçãos', () => {
  it('são seis, e o sino sempre mostra três diferentes que ele ainda não tem', () => {
    expect(blessingsConfig).toHaveLength(6);
    for (let i = 0; i < 40; i++) {
      const drawn = drawBlessings(['toll'], Math.random).map(({ id }) => id);
      expect(new Set(drawn).size).toBe(3);
      expect(drawn).not.toContain('toll');
    }
    expect(drawBlessings(['toll', 'trail', 'mercy', 'agony', 'scar'], Math.random)).toHaveLength(1);
  });

  it('cada sino dá uma; morrer leva todas e faz os sinos tocarem de novo', () => {
    const bus = new EventBus();
    const state = new GameState('S1');
    const blessings = new Blessings(state, bus, () => 0);
    const vitals = new Vitals(combatConfig, bus);
    const at = tileToWorld({ x: 46, y: 17 });
    const room = new Exploration(rooms.get('S4')!, at, state, vitals, bus, blessings);
    const offers: string[][] = [];
    bus.on('blessing:offered', ({ choices }) => offers.push(choices.map(({ id }) => id)));
    const spot = () => room.target({ ...at, onFloor: true, state: 'idle' });
    expect(spot()!.ready).toBe(true);
    spot()!.use();
    expect(offers).toEqual([['toll', 'trail', 'mercy']]);
    blessings.choose('trail', 'S4');
    expect(blessings.has('trail')).toBe(true);
    expect(spot()).toBeNull();
    state.die({ x: 0, y: 0 }, 'imp');
    expect(blessings.active).toEqual([]);
    expect(spot()).not.toBeNull();
  });
});

describe('efeito de cada bênção', () => {
  it('Badalada: só o terceiro golpe solta a onda, que corre e acerta longe', () => {
    const { press, run, player, lost } = arena(['toll'], 150);
    for (let i = 0; i < 2; i++) {
      press('attack');
      run(0.3);
      expect(player.echoes).toHaveLength(0);
    }
    press('attack');
    run(0.9);
    expect(lost()).toBe(number('toll').damage);
  });

  it('Procissão: o dash fere uma vez só quem ele atravessa', () => {
    const { press, run, lost } = arena(['trail'], 40);
    press('dash');
    run(1.2);
    expect(lost()).toBe(number('trail').damage);
  });

  it('Penitência: o aparo devolve 8 de vida', () => {
    const { player, vitals, input, system, run, foe } = arena(['mercy']);
    vitals.damage(50);
    input.press('parry', 'toque');
    run(STEP_SECONDS * 2);
    const swing = { attacker: foe, attack: strike(10), strength: 'light', critical: false, direction: -1 } as const;
    system.strike({ ...swing, struck: new Set() }, player.hurtbox);
    expect(vitals.health.current).toBe(58);
  });

  it('Última Hora: 25% a mais, e só com menos de 40% de vida', () => {
    const { press, run, vitals, lost } = arena(['agony'], 30);
    vitals.damage(60);
    press('attack');
    run(0.5);
    const normal = lost();
    expect(normal).toBe(10);
    vitals.damage(1);
    run(1);
    press('attack');
    run(0.5);
    expect(lost() - normal).toBe(13);
  });

  it('Ferida Aberta: 15 a mais depois de 0,6 s, sem crítico mesmo no atordoado', () => {
    const { press, run, vitals, lost, bus, foe } = arena(['scar'], 40);
    vitals.gainFervor(100);
    press('dimensional');
    let cut = false;
    bus.on('combat:hit', () => (cut = true));
    while (!cut) run(STEP_SECONDS);
    expect(lost()).toBe(60);
    foe.onParried();
    expect(foe.isCounterOpen).toBe(true);
    run(0.5);
    expect(lost()).toBe(60);
    run(0.3);
    expect(lost()).toBe(75);
    // O dano extra não gasta a abertura do contra-ataque.
    expect(foe.isCounterOpen).toBe(true);
  });

  it('Colheita: executar devolve 30 de fervor', () => {
    const { press, run, vitals, foe } = arena(['harvest'], 30);
    const hit = { amount: 1, critical: false, strength: 'light', direction: 1 } as const;
    foe.takeHit({ ...hit, posture: 1000 });
    expect(foe.isExecutable).toBe(true);
    press('attack');
    run(0.6);
    expect(vitals.fervor.current).toBe(30);
  });

  it('sem bênção, nada disso acontece', () => {
    const { press, run, player, lost } = arena([], 150);
    for (let i = 0; i < 3; i++) {
      press('attack');
      run(0.3);
    }
    press('dash');
    run(0.5);
    expect(player.echoes).toHaveLength(0);
    expect(lost()).toBe(0);
  });
});

describe('quem matou o Paulinho', () => {
  it('fica anotado, até quando foi fogo ou coluna de sangue', () => {
    const { player, vitals, system, bus, foe } = arena([]);
    const parts = enemyParts({ system, bus, player }, 200, 0);
    parts.projectiles.erupt(foe, player.x, 0, 0);
    for (let i = 0; i < 120; i++) parts.projectiles.fixedUpdate(STEP_SECONDS);
    expect(vitals.health.current).toBeLessThan(100);
    expect(player.lastFoe).toBe('imp');
    player.touchSpikes();
    expect(player.lastFoe).toBe('spikes');
    const guard = new ShieldBearer(shieldBearerConfig, { ...parts, kind: 'shieldBearer' });
    expect(guard.breed).toBe('shieldBearer');
  });
});

describe('a velha sineira', () => {
  const fresh = () => new GameState('S1');

  it('tem pelo menos 8 conversas, e uma para cada jeito de morrer na fase', () => {
    expect(dialoguesConfig.length).toBeGreaterThanOrEqual(8);
    expect(new Set(dialoguesConfig.map(({ id }) => id)).size).toBe(dialoguesConfig.length);
    for (const killer of [...ENEMY_KINDS.filter((kind) => !kind.startsWith('training')), 'spikes'])
      expect(
        dialoguesConfig.some((item) => item.killer === killer),
        killer,
      ).toBe(true);
  });

  it('se apresenta uma vez; depois conversa à toa, sem repetir em seguida', () => {
    const state = fresh();
    expect(nextDialogue(state).id).toBe('first');
    talk(state);
    expect(hasNews(state)).toBe(false);
    const seen = Array.from({ length: 4 }, () => {
      const { id } = nextDialogue(state);
      talk(state);
      return id;
    });
    expect(new Set(seen).size).toBe(4);
  });

  it('comenta quem o matou, uma vez por morte, e varia na próxima', () => {
    const state = fresh();
    talk(state);
    const comments: string[] = [];
    for (let i = 0; i < 2; i++) {
      state.die({ x: 0, y: 0 }, 'shieldBearer');
      comments.push(nextDialogue(state).id);
      talk(state);
      expect(hasNews(state)).toBe(false);
    }
    expect(comments.sort()).toEqual(['pike1', 'pike2']);
  });

  it('reage ao demônio, à relíquia, à bênção e ao número de mortes', () => {
    const state = fresh();
    talk(state);
    for (const [flag, id] of [
      ['demonio-derrotado', 'demon'],
      ['relicario', 'relic'],
      ['primeira-bencao', 'blessed'],
      ['mundo-vencido:blood', 'portal'],
    ] as const) {
      state.setFlag(flag);
      expect(nextDialogue(state).id).toBe(id);
      talk(state);
    }
    for (let i = 0; i < 5; i++) state.die({ x: 0, y: 0 }, 'imp');
    expect(nextDialogue(state).id).toBe('death5');
  });
});

describe('relíquia', () => {
  it('dá 20 de vida máxima para sempre, uma vez só', () => {
    const bus = new EventBus();
    const state = new GameState('S1');
    const vitals = new Vitals(combatConfig, bus);
    const at = tileToWorld({ x: 20, y: 13 });
    const room = new Exploration(rooms.get('S10')!, at, state, vitals, bus, new Blessings(state, bus));
    vitals.damage(70);
    const spot = () => room.target({ ...at, onFloor: true, state: 'idle' });
    spot()!.use();
    expect(vitals.health).toMatchObject({ current: 120, max: 120 });
    expect(spot()).toBeNull();
    state.die({ x: 0, y: 0 });
    expect(state.bonusHealth).toBe(20);
  });
});

describe('save da versão 4', () => {
  it('vira a versão atual sem perder nada, e uma morte antiga não gera comentário', () => {
    const { blessings, shrines, heard, talks, toldDeaths, killer, camps: _, ...old } = new GameState('S1').progress;
    expect([blessings, shrines, heard, talks, toldDeaths, killer]).toEqual([[], [], [], 0, 0, null]);
    const progress = { ...old, coins: 777, deaths: 3 };
    const storage = memoryStorage({ 'paulinho-do-grau.save': JSON.stringify({ version: 4, progress }) });
    const loaded = new SaveManager(() => storage).load()!;
    expect(loaded).toMatchObject({ ...progress, blessings: [], toldDeaths: 3, camps: [progress.altarRoomId] });
  });
});
