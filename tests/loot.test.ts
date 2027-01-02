import { describe, expect, it } from 'vitest';
import { artifactById } from '../src/artifacts/artifacts';
import type { Hit } from '../src/core/combat/CombatSystem';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import {
  ARTIFACT_IDS,
  artifactsConfig,
  BOW_IDS,
  bowsConfig,
  combatConfig,
  impConfig,
  playerConfig,
  RING_IDS,
  ringsConfig,
  trainingDummyConfig,
  worldsConfig,
  type ArtifactId,
  type BowId,
} from '../src/data';
import { Imp } from '../src/enemies/imp/Imp';
import { TrainingDummy } from '../src/enemies/training-dummy/TrainingDummy';
import { EventBus, type GameEvents } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { SaveManager } from '../src/services/SaveManager';
import { Vitals } from '../src/services/Vitals';
import { Armory } from '../src/weapons/Armory';
import { bowById } from '../src/weapons/bows';
import { createPlayer, enemyParts, FakeBody, memoryStorage } from './helpers';

const KEY = 'paulinho-do-grau.save';

function shop(coins = 10000) {
  const bus = new EventBus();
  const state = new GameState('S1');
  state.gainCoins(coins);
  const armory = new Armory(state, bus);
  return { bus, state, armory, vitals: new Vitals(combatConfig, bus, state) };
}

interface Setup {
  distance?: number | number[];
  height?: number;
  imp?: boolean;
  luck?: number;
  worn?: ArtifactId[];
  wall?: number;
  floor?: number;
}

/** Paulinho com um arco e artefatos, diante de alvos no mesmo chão. */
function range(bow: BowId | null, setup: Setup = {}) {
  const { distance = 160, height = 0, imp = false, luck = 0.9, worn = [], wall = Infinity } = setup;
  const body = new FakeBody();
  let candle = true;
  const loot: number[] = [];
  const solidAt = (x: number, y: number) => y >= 0 || x >= wall;
  const kit = createPlayer(body, [], {
    bow: () => bowById(bow),
    worn: (id) => worn.includes(id),
    snuff: () => candle && !(candle = false),
    loot: (coins) => loot.push(coins),
    solidAt,
    random: () => luck,
  });
  const { bus, input, player } = kit;
  const targets = [distance].flat().map((x) => {
    const parts = enemyParts(kit, x, height, { solidAt });
    return imp ? new Imp(impConfig, parts, false) : new TrainingDummy(trainingDummyConfig, parts, false);
  });
  const hits: GameEvents['combat:hit'][] = [];
  const events: string[] = [];
  bus.on('combat:hit', (hit) => hit.target === 'enemy' && hits.push(hit));
  for (const event of ['arrow:shot', 'arrow:hit', 'arrow:stuck', 'arrow:blast'] as const)
    bus.on(event, () => events.push(event.slice(6)));
  const step = (times = 1, think = false) => {
    for (let i = 0; i < times; i++) {
      input.tick(STEP_SECONDS);
      player.fixedUpdate(STEP_SECONDS);
      if (think) for (const target of targets) target.fixedUpdate(STEP_SECONDS);
      body.step();
    }
  };
  const shoot = () => {
    input.press('shoot', 'toque');
    step();
    input.release('shoot', 'toque');
  };
  step(2);
  return { ...kit, body, targets, hits, events, loot, step, shoot };
}

describe('dados dos itens', () => {
  it('há um item para cada nome, do mais barato ao mais caro', () => {
    expect(bowsConfig.map(({ id }) => id).sort()).toEqual([...BOW_IDS].sort());
    expect(artifactsConfig.items.map(({ id }) => id).sort()).toEqual([...ARTIFACT_IDS].sort());
    expect(ringsConfig.map(({ id }) => id)).toEqual([...RING_IDS]);
    for (const list of [bowsConfig, artifactsConfig.items]) {
      const prices = list.map(({ price }) => price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
  });

  it('cada anel é de um mundo diferente que existe', () => {
    const worlds = ringsConfig.map(({ world }) => world);
    expect(new Set(worlds).size).toBe(worlds.length);
    for (const world of worlds) expect(worldsConfig.some(({ id }) => id === world)).toBe(true);
  });
});

describe('arco e flecha', () => {
  it('sem arco, o botão não faz nada', () => {
    const { shoot, step, events, player } = range(null);
    shoot();
    step(40);
    expect([events, player.state]).toEqual([[], 'idle']);
  });

  it('a flecha voa até o inimigo longe e some nele', () => {
    const { shoot, step, hits, events, player } = range('ebony', { distance: 300 });
    shoot();
    expect(player.state).toBe('shoot');
    step(60);
    expect(hits.map(({ amount }) => amount)).toEqual([bowById('ebony')!.damage]);
    expect([events, player.arrows.length, player.state]).toEqual([['shot', 'hit'], 0, 'idle']);
  });

  it('acerta também quem está colado nele', () => {
    const { shoot, step, hits } = range('ebony', { distance: 20 });
    shoot();
    step(40);
    expect(hits).toHaveLength(1);
  });

  it('mira sozinho em quem está no alto', () => {
    const { shoot, step, hits } = range('ebony', { distance: 170, height: -70 });
    shoot();
    step(60);
    expect(hits).toHaveLength(1);
  });

  it('não mira através da parede: a flecha fica cravada e depois some', () => {
    const { shoot, step, hits, events, player } = range('ebony', { distance: 200, wall: 100 });
    shoot();
    step(40);
    expect([hits.length, events]).toEqual([0, ['shot', 'stuck']]);
    expect(player.arrows).toHaveLength(1);
    step(80);
    expect(player.arrows).toHaveLength(0);
  });

  it('só atira de novo depois da recarga', () => {
    const { shoot, step, events, player } = range('ebony');
    const shots = () => events.filter((event) => event === 'shot').length;
    shoot();
    step(30);
    expect(player.waits.shoot.left).toBeGreaterThan(0);
    shoot();
    step(15);
    expect(shots()).toBe(1);
    step(30);
    shoot();
    step(15);
    expect(shots()).toBe(2);
  });

  it('atira no ar, sem parar o pulo', () => {
    const { body, shoot, step, player, hits } = range('ebony');
    body.y = -60;
    body.floor = 0;
    body.onFloor = false;
    step();
    shoot();
    expect(player.state).toBe('shoot');
    const before = body.y;
    step(8);
    expect(body.y).not.toBe(before);
    step(60);
    expect([player.state, hits.length]).toEqual(['idle', 1]);
  });

  it('o dash interrompe a mira e a flecha não sai', () => {
    const { input, shoot, step, events, player } = range('ebony');
    shoot();
    input.press('dash', 'toque');
    step();
    expect(player.state).toBe('dash');
    step(30);
    expect(events).toEqual([]);
  });

  it('ébano: com sorte, causa o dobro', () => {
    const { shoot, step, hits } = range('ebony', { luck: 0.1 });
    shoot();
    step(40);
    expect(hits[0]).toMatchObject({ amount: bowById('ebony')!.damage * 2, critical: true });
  });

  it('primitivo atravessa a fila inteira; ébano para no primeiro', () => {
    const line = { distance: [100, 150, 200] };
    for (const [id, count] of [
      ['fangs', 3],
      ['ebony', 1],
    ] as const) {
      const { shoot, step, hits } = range(id, line);
      shoot();
      step(60);
      expect(hits, id).toHaveLength(count);
    }
  });

  it('dourado dá moedas a mais só quando mata', () => {
    const { shoot, step, loot, targets } = range('greed', { imp: true });
    for (let i = 0; i < 6 && !(targets[0] as Imp).isDefeated; i++) {
      expect(loot).toEqual([]);
      shoot();
      step(70);
    }
    expect(loot).toEqual([bowById('greed')!.power.amount]);
  });

  it('anões: a explosão pega quem está em volta, e também na parede', () => {
    const near = range('forge', { distance: [150, 185] });
    near.shoot();
    near.step(50);
    expect(near.events).toContain('blast');
    expect(near.hits).toHaveLength(2);
    const wall = range('forge', { distance: 400, wall: 120 });
    wall.shoot();
    wall.step(50);
    expect(wall.events).toEqual(['shot', 'stuck', 'blast']);
  });

  it('vidro solta três flechas', () => {
    const { shoot, step, player } = range('glass', { distance: 400 });
    shoot();
    step(16);
    expect(player.arrows).toHaveLength(3);
  });

  it('ancestral prende o inimigo comum', () => {
    const { shoot, step, targets } = range('ancient', { imp: true });
    shoot();
    step(35);
    expect(targets[0]!.state).toBe('stunned');
  });

  it.each(['night', 'frost', 'fire'] as const)('%s deixa o mal no corpo', (id) => {
    const { shoot, step, targets } = range(id, { imp: true });
    const felt: unknown[] = [];
    (targets[0] as Imp).afflict = (affliction) => void felt.push(affliction);
    shoot();
    step(40);
    const { kind, amount, time } = bowById(id)!.power;
    expect(felt).toEqual([{ kind, amount, seconds: time }]);
  });

  it('mortos-vivos: a alma devolve vida ao acertar', () => {
    const { shoot, step, vitals, hits } = range('undead');
    vitals.damage(40);
    const before = vitals.health.current;
    shoot();
    step(60);
    expect([hits.length, vitals.health.current - before]).toEqual([1, bowById('undead')!.power.amount]);
  });
});

describe('artefatos', () => {
  const dashWait = (worn: ArtifactId[]) => {
    const { input, step, player } = range(null, { worn });
    input.press('dash', 'toque');
    step();
    return player.waits.dash.total;
  };

  it('pena: o dash recarrega mais depressa', () => {
    expect(dashWait([])).toBe(playerConfig.dash.cooldown);
    expect(dashWait(['feather'])).toBeCloseTo(playerConfig.dash.cooldown * artifactById('feather').amount);
  });

  it('garra: o agarrão volta em 3 segundos', () => {
    expect(range(null).player.waits.grab.total).toBe(5);
    expect(range(null, { worn: ['claw'] }).player.waits.grab.total).toBeCloseTo(3);
  });

  it('cálice: os golpes enchem mais fervor', () => {
    const gained = (worn: ArtifactId[]) => {
      const { input, step, vitals } = range(null, { worn, distance: 45 });
      input.press('attack', 'toque');
      step(20);
      return vitals.fervor.current;
    };
    expect(gained(['chalice'])).toBeCloseTo(gained([]) * artifactById('chalice').amount);
  });

  it('presas: cada morte devolve vida, menos a de quem não vale nada', () => {
    const { bus, vitals } = range(null, { worn: ['fang'] });
    vitals.damage(50);
    const died = (coins: number) => bus.emit('enemy:died', { ...({} as GameEvents['enemy:died']), x: 0, y: 0, coins });
    died(0);
    expect(vitals.health.current).toBe(50);
    died(10);
    expect(vitals.health.current).toBe(50 + artifactById('fang').amount);
  });

  const wound = (amount: number): Hit => ({ amount, posture: 0, strength: 'light', critical: false, direction: 1 });

  it('coroa: quem está perto sangra quando ele é ferido', () => {
    const { player, hits } = range(null, { worn: ['crown'], distance: [40, 300] });
    player.takeHit(wound(10));
    expect(hits.map(({ amount }) => amount)).toEqual([artifactById('crown').amount]);
  });

  it('vela: salva uma vez do golpe mortal', () => {
    const { player, vitals, step } = range(null, { worn: ['candle'] });
    const hit = wound(500);
    player.takeHit(hit);
    expect([vitals.health.current, player.state]).toEqual([artifactById('candle').amount, 'hurt']);
    step(150);
    player.takeHit(hit);
    expect(player.state).toBe('dead');
  });

  it('a vela acende de novo no altar', () => {
    const { armory, bus } = shop();
    expect([armory.snuffCandle(), armory.snuffCandle()]).toEqual([true, false]);
    bus.emit('altar:used');
    expect(armory.snuffCandle()).toBe(true);
  });

  it('mão do avarento: metade a mais de moedas', () => {
    const { armory } = shop(500);
    armory.reward(10);
    expect(armory.coins).toBe(510);
    armory.buyArtifact(artifactById('miser'));
    armory.toggleArtifact(artifactById('miser'));
    armory.reward(10);
    expect(armory.coins).toBe(25);
  });

  it('só dois ao mesmo tempo: sai o mais antigo', () => {
    const { armory, state } = shop();
    for (const id of ['crown', 'feather', 'heart'] as const) {
      armory.toggleArtifact(artifactById(id));
      expect(armory.wears(id)).toBe(false);
      armory.buyArtifact(artifactById(id));
      armory.toggleArtifact(artifactById(id));
    }
    expect(state.progress.worn).toEqual(['feather', 'heart']);
    expect(state.bonusHealth).toBe(artifactById('heart').amount);
    armory.toggleArtifact(artifactById('heart'));
    expect([state.progress.worn, state.bonusHealth]).toEqual([['feather'], 0]);
  });
});

describe('poção de vida', () => {
  it('custa 10 moedas, e cabem cinco', () => {
    const { armory } = shop(100);
    for (let i = 0; i < 5; i++) expect(armory.buyPotion()).toBe(true);
    expect([armory.buyPotion(), armory.coins, armory.potions]).toEqual([false, 50, 5]);
  });

  it('é usada depois dos frascos e cura igual', () => {
    const { armory, vitals } = shop();
    armory.buyPotion();
    vitals.damage(99);
    for (const left of [
      [1, 1],
      [0, 1],
      [0, 0],
    ]) {
      const before = vitals.health.current;
      vitals.drink();
      expect([vitals.flasks, vitals.potions]).toEqual(left);
      expect(vitals.health.current).toBe(Math.min(100, before + combatConfig.healing.amount));
      vitals.damage(20);
    }
    expect(vitals.canDrink).toBe(false);
  });
});

describe('compras e save', () => {
  it('o arco equipado pode ser guardado', () => {
    const { armory } = shop();
    const bow = bowById('ebony')!;
    armory.toggleBow(bow);
    expect(armory.bow).toBeNull();
    expect([armory.buyBow(bow), armory.buyBow(bow)]).toEqual([true, false]);
    armory.toggleBow(bow);
    expect(armory.bow?.id).toBe('ebony');
    armory.toggleBow(bow);
    expect(armory.bow).toBeNull();
  });

  it('sem moedas nada é vendido', () => {
    const { armory, state } = shop(9);
    expect([armory.buyBow(bowById('ebony')!), armory.buyArtifact(artifactById('heart')), armory.buyPotion()]).toEqual([
      false,
      false,
      false,
    ]);
    expect(state.progress).toMatchObject({ coins: 9, bows: [], artifacts: [], potions: 0 });
  });

  it('save antigo abre sem compras e já com os anéis dos chefes vencidos', () => {
    const storage = memoryStorage();
    new SaveManager(() => storage).save(new GameState('S1').progress);
    const { progress } = JSON.parse(storage.data[KEY]!);
    for (const field of ['bows', 'bow', 'artifacts', 'worn', 'potions']) delete progress[field];
    const text = JSON.stringify({ version: 6, progress: { ...progress, flags: ['demonio-derrotado'] } });
    const loaded = new SaveManager(() => memoryStorage({ [KEY]: text })).load()!;
    expect(loaded).toMatchObject({ bows: [], bow: null, artifacts: [], worn: [], potions: 0 });
    const state = new GameState('S1');
    state.restore(loaded);
    expect(ringsConfig.filter((ring) => state.hasRing(ring)).map(({ id }) => id)).toEqual(['horned']);
  });

  it('a sala de teste leva uma cópia das compras, sem mexer no save', () => {
    const { armory, state } = shop();
    armory.buyBow(bowById('fire')!);
    armory.toggleBow(bowById('fire')!);
    armory.buyPotion();
    const test = new GameState('T3');
    test.carryArsenal(state.progress);
    test.usePotion();
    test.progress.bows.push('ebony');
    expect(state.progress).toMatchObject({ bows: ['fire'], potions: 1 });
    expect(test.progress).toMatchObject({ bow: 'fire', potions: 0 });
  });
});
