import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { impConfig, SWORD_IDS, swordsConfig, trainingDummyConfig, type SwordId } from '../src/data';
import { Imp } from '../src/enemies/imp/Imp';
import { TrainingDummy } from '../src/enemies/training-dummy/TrainingDummy';
import { EventBus, type GameEvents } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { SaveManager } from '../src/services/SaveManager';
import { Armory } from '../src/weapons/Armory';
import { swordById } from '../src/weapons/swords';
import { createPlayer, enemyParts, FakeBody, memoryStorage } from './helpers';

const KEY = 'paulinho-do-grau.save';
const FOR_SALE = SWORD_IDS.filter((id) => id !== 'shadow');

function armory() {
  const bus = new EventBus();
  const state = new GameState('S1');
  const log: string[] = [];
  for (const name of ['sword:bought', 'sword:equipped', 'shop:refused', 'save:request'] as const)
    bus.on(name, () => void log.push(name));
  return { state, log, armory: new Armory(state, bus) };
}

/** Paulinho com uma espada, diante de um boneco (que não morre) ou de um brutamontes. */
function duel(id: SwordId, { distance = 50, imp = false, lucky = 0.9 } = {}) {
  const body = new FakeBody();
  const kit = createPlayer(body, [], {
    sword: () => swordById(id),
    solidAt: (_x, y) => y >= 0,
    random: () => lucky,
  });
  const { bus, input, player } = kit;
  const parts = enemyParts(kit, distance, 0);
  const target = imp ? new Imp(impConfig, parts, false) : new TrainingDummy(trainingDummyConfig, parts, false);
  const hits: GameEvents['combat:hit'][] = [];
  bus.on('combat:hit', (hit) => hit.target === 'enemy' && hits.push(hit));
  const aches: GameEvents['combat:ache'][] = [];
  bus.on('combat:ache', (ache) => aches.push(ache));
  const step = (times = 1) => {
    for (let i = 0; i < times; i++) {
      input.tick(STEP_SECONDS);
      player.fixedUpdate(STEP_SECONDS);
      target.fixedUpdate(STEP_SECONDS);
      body.step();
    }
  };
  const tap = (action: 'attack' | 'dimensional') => {
    input.press(action, 'toque');
    step();
    input.release(action, 'toque');
  };
  step(2);
  return { ...kit, target, hits, aches, step, tap };
}

describe('moedas', () => {
  it('inimigo comum vale 10 e o chefe, 2.000', () => {
    const { armory: shop, state } = armory();
    shop.reward(impConfig.coins);
    expect([shop.coins, state.progress.kills]).toEqual([10, 1]);
  });

  it('boneco de treino não dá nada', () => {
    const { armory: shop, state } = armory();
    shop.reward(0);
    expect([shop.coins, state.progress.kills]).toEqual([0, 0]);
  });

  it('quem já tinha vencido o demônio recebe as 2.000 ao abrir o save antigo', () => {
    const old = (flags: string[]) => {
      const storage = memoryStorage();
      new SaveManager(() => storage).save(new GameState('S1').progress);
      const { progress } = JSON.parse(storage.data[KEY]!);
      for (const field of ['coins', 'kills', 'swords', 'sword']) delete progress[field];
      const text = JSON.stringify({ version: 3, progress: { ...progress, flags } });
      return new SaveManager(() => memoryStorage({ [KEY]: text })).load();
    };
    expect(old(['demonio-derrotado'])).toMatchObject({ coins: 2000, swords: ['shadow'], sword: 'shadow' });
    expect(old([])).toMatchObject({ coins: 0 });
  });
});

describe('loja', () => {
  it('sem moedas não vende', () => {
    const { armory: shop, log } = armory();
    expect(shop.buy(swordById('candle'))).toBe(false);
    expect([shop.owns(swordById('candle')), log]).toEqual([false, ['shop:refused']]);
  });

  it('comprar desconta, guarda no arsenal e salva; só uma vez', () => {
    const { armory: shop, log } = armory();
    shop.grant(400);
    expect(shop.buy(swordById('candle'))).toBe(true);
    expect([shop.coins, shop.owns(swordById('candle')), shop.equipped.id]).toEqual([250, true, 'shadow']);
    expect(log).toEqual(['sword:bought', 'save:request']);
    expect(shop.buy(swordById('candle'))).toBe(false);
    expect(shop.coins).toBe(250);
  });

  it('só equipa o que é seu', () => {
    const { armory: shop } = armory();
    shop.equip(swordById('horn'));
    expect(shop.equipped.id).toBe('shadow');
    shop.grant(9999);
    shop.buy(swordById('horn'));
    shop.equip(swordById('horn'));
    expect(shop.equipped.id).toBe('horn');
  });

  it('cada espada tem poder e golpe especial só dela, e as caras são as melhores', () => {
    const sale = swordsConfig.filter(({ price }) => price > 0);
    expect(sale).toHaveLength(13);
    expect(new Set(sale.map(({ power }) => power.kind)).size).toBe(13);
    expect(new Set(sale.map(({ special }) => special.name)).size).toBe(13);
    expect(sale.map(({ price }) => price)).toEqual(sale.map(({ price }) => price).sort((a, b) => a - b));
  });
});

describe('golpes especiais', () => {
  it.each(FOR_SALE)('%s acerta quem está na frente e termina', (id) => {
    const { vitals, tap, step, hits, player } = duel(id);
    vitals.gainFervor(100);
    tap('dimensional');
    step(30);
    expect(vitals.fervor.current).toBeLessThan(100);
    step(260);
    const total = hits.reduce((sum, { amount }) => sum + amount, 0);
    expect(total).toBeGreaterThanOrEqual(40);
    // Nenhum golpe sozinho pode derrubar o demônio.
    expect(total).toBeLessThan(200);
    expect(player.strikes).toHaveLength(0);
  });

  it('sem fervor não sai', () => {
    const { tap, step, hits, player } = duel('crystal');
    tap('dimensional');
    step(120);
    expect([hits.length, player.strikes.length]).toEqual([0, 0]);
  });
});

describe('poderes', () => {
  it('a vela queima aos poucos, sem empurrar', () => {
    const { tap, step, aches } = duel('candle', { imp: true, distance: 40 });
    tap('attack');
    step(60);
    expect(aches.length).toBeGreaterThan(0);
    expect(aches.every(({ kind }) => kind === 'burn')).toBe(true);
  });

  it('a água deixa lento e o veneno dura mais que o fogo', () => {
    const wet = duel('water', { imp: true, distance: 40 });
    wet.tap('attack');
    wet.step(20);
    expect((wet.target as Imp).afflictions.pace).toBe(swordById('water').power.amount);
    expect(swordById('spider').power.time).toBeGreaterThan(swordById('candle').power.time);
  });

  it('o cristal causa o dobro quando tem sorte', () => {
    const damage = (lucky: number) => {
      const { tap, step, hits } = duel('crystal', { lucky });
      tap('attack');
      step(20);
      return hits[0]!.amount;
    };
    expect(damage(0.1)).toBe(damage(0.9) * 2);
  });

  it('a madeira cura com o tempo e a carne cura com o dano', () => {
    const wood = duel('wood');
    wood.vitals.damage(50);
    wood.step(60 * 7);
    expect(wood.vitals.health.current).toBe(52);
    const flesh = duel('flesh');
    flesh.vitals.damage(50);
    flesh.tap('attack');
    flesh.step(20);
    expect(flesh.vitals.health.current).toBeGreaterThan(50);
  });

  it('a bruxa enche o fervor mais rápido', () => {
    const gained = (id: SwordId) => {
      const { tap, step, vitals } = duel(id);
      tap('attack');
      step(20);
      return vitals.fervor.current;
    };
    expect(gained('witch')).toBeGreaterThan(gained('shadow') * 1.8);
  });

  it('a espada inicial continua igual ao que era', () => {
    const { tap, step, hits, vitals } = duel('shadow');
    tap('attack');
    step(40);
    expect([hits[0]!.amount, vitals.fervor.current]).toEqual([10, 8]);
  });
});
