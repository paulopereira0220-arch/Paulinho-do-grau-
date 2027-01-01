import { describe, expect, it } from 'vitest';
import { damageAmount, type Combatant, type Hit, type HitOutcome } from '../src/core/combat/CombatSystem';
import { Fervor } from '../src/core/components/Fervor';
import { Health } from '../src/core/components/Health';
import { Posture } from '../src/core/components/Posture';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { combatConfig, trainingDummyConfig } from '../src/data';
import { TrainingDummy } from '../src/enemies/training-dummy/TrainingDummy';
import type { Action } from '../src/input/actions';
import type { GameEvents } from '../src/services/EventBus';
import { createPlayer, FakeBody } from './helpers';

const { claws, dimensional, parry, player: playerRules } = combatConfig;

function arena({ distance = 26, armed = false } = {}) {
  const body = new FakeBody();
  const kit = createPlayer(body);
  const { bus, input, player, system } = kit;
  const dummy = new TrainingDummy(trainingDummyConfig, { system, bus, player, x: distance, y: 0 }, armed);
  const hits: GameEvents['combat:hit'][] = [];
  const log: string[] = [];
  bus.on('combat:hit', (hit) => hits.push(hit));
  bus.on('combat:parried', () => log.push('aparo'));
  bus.on('combat:posture-broken', () => log.push('postura'));
  bus.on('player:denied', () => log.push('negado'));
  bus.on('player:died', () => log.push('morreu'));
  const step = (times = 1) => {
    for (let i = 0; i < times; i++) {
      input.tick(STEP_SECONDS);
      player.fixedUpdate(STEP_SECONDS);
      dummy.fixedUpdate(STEP_SECONDS);
      body.step();
    }
  };
  const tap = (action: Action) => {
    input.press(action, 'toque');
    step();
    input.release(action, 'toque');
  };
  const until = (condition: () => boolean, limit = 400) => {
    for (let i = 0; i < limit && !condition(); i++) step();
    expect(condition()).toBe(true);
  };
  const damage = () => hits.filter(({ target }) => target === 'enemy').map(({ amount }) => amount);
  step(2);
  return { ...kit, body, dummy, hits, log, step, tap, until, damage };
}

const incoming = (changes: Partial<Hit> = {}): Hit => ({
  amount: 12,
  posture: 0,
  critical: false,
  strength: 'light',
  direction: -1,
  ...changes,
});

describe('peças básicas', () => {
  it('vida não passa do máximo nem fica negativa', () => {
    const health = new Health(100);
    health.heal(50);
    expect(health.current).toBe(100);
    health.damage(130);
    expect([health.current, health.isEmpty]).toEqual([0, true]);
  });

  it('fervor vai de 0 a 100 e não gasta o que não tem', () => {
    const fervor = new Fervor(100);
    fervor.gain(39);
    expect([fervor.spend(40), fervor.current]).toEqual([false, 39]);
    fervor.gain(500);
    expect([fervor.current, fervor.spend(40), fervor.current]).toEqual([100, true, 60]);
  });

  it('postura quebra uma vez só e se recupera depois de um tempo', () => {
    const posture = new Posture(20, 10, 1);
    expect([posture.damage(15), posture.damage(15), posture.damage(15)]).toEqual([false, true, false]);
    posture.refill();
    posture.damage(10);
    posture.update(0.5);
    expect(posture.current).toBe(10);
    posture.update(0.5);
    expect(posture.current).toBe(15);
  });

  it('crítico multiplica por 2', () => {
    expect([damageAmount(8, false, 2), damageAmount(8, true, 2)]).toEqual([8, 16]);
  });
});

describe('garras', () => {
  it('o combo causa 8, 8 e 16, e cada acerto dá 8 de fervor', () => {
    const { input, damage, vitals, step, until } = arena();
    for (let i = 0; i < 3; i++) {
      input.press('attack', `t${i}`);
      input.release('attack', `t${i}`);
      until(() => damage().length === i + 1);
      step(3);
    }
    expect(damage()).toEqual([8, 8, 16]);
    expect(vitals.fervor.current).toBe(3 * claws.fervorPerHit);
  });

  it('esperar demais recomeça o combo do primeiro golpe', () => {
    const { tap, step, damage } = arena();
    for (let i = 0; i < 3; i++) {
      tap('attack');
      step(60);
    }
    expect(damage()).toEqual([8, 8, 8]);
  });

  it('no ar causa 10', () => {
    const { tap, until, damage, body, step, player } = arena();
    tap('jump');
    step(4);
    tap('attack');
    expect(player.state).toBe('airAttack');
    until(() => damage().length > 0);
    expect(damage()).toEqual([10]);
    expect(body.y).toBeLessThan(0);
  });

  it('longe demais não acerta nem dá fervor', () => {
    const { tap, step, damage, vitals } = arena({ distance: 90 });
    tap('attack');
    step(40);
    expect([damage(), vitals.fervor.current]).toEqual([[], 0]);
  });

  it('o dash cancela a recuperação, mas não a preparação', () => {
    const { tap, step, player, until } = arena();
    tap('attack');
    tap('dash');
    expect(player.state).toBe('attack');
    step(20);
    tap('attack');
    until(() => player.action?.phase === 'recovery');
    tap('dash');
    expect(player.state).toBe('dash');
  });
});

describe('pulo durante a garra', () => {
  it('apertado no começo do golpe, sai assim que o golpe acerta', () => {
    const { tap, step, player, until, damage } = arena();
    tap('attack');
    tap('jump');
    expect(player.state).toBe('attack');
    until(() => player.state === 'jump', 20);
    expect(damage()).toEqual([8]);
    step();
  });
});

describe('Corte Dimensional', () => {
  it('gasta 40, causa sempre 60 e é crítico', () => {
    const { vitals, tap, until, hits } = arena({ distance: 110 });
    vitals.gainFervor(50);
    tap('dimensional');
    expect(vitals.fervor.current).toBe(10);
    until(() => hits.length > 0);
    expect(hits[0]).toMatchObject({ amount: 60, critical: true, strength: 'dimensional' });
  });

  it('continua em 60 contra um inimigo aberto a crítico: multiplicadores não se somam', () => {
    const { vitals, tap, until, hits, dummy } = arena();
    vitals.gainFervor(40);
    tap('dimensional');
    until(() => !!hits.length || dummy.isCounterOpen || (dummy.onParried(), false));
    until(() => hits.length > 0);
    expect(hits[0]!.amount).toBe(60);
  });

  it('com menos de 40 de fervor avisa, não gasta e não sai', () => {
    const { vitals, tap, step, player, log, damage } = arena();
    vitals.gainFervor(39);
    tap('dimensional');
    expect(player.state).toBe('idle');
    step(60);
    expect([log, vitals.fervor.current, damage()]).toEqual([['negado'], 39, []]);
  });

  it('levar dano na preparação interrompe e devolve metade do fervor', () => {
    const { vitals, tap, step, player, damage } = arena();
    vitals.gainFervor(40);
    tap('dimensional');
    step(10);
    player.takeHit(incoming());
    expect([player.state, vitals.fervor.current]).toEqual(['hurt', 20]);
    step(60);
    expect(damage()).toEqual([]);
  });

  it('o dash só cancela a segunda metade da recuperação', () => {
    const { vitals, tap, step, player, until } = arena();
    vitals.gainFervor(40);
    tap('dimensional');
    until(() => player.action?.phase === 'recovery');
    tap('dash');
    expect(player.state).toBe('dimensional');
    step(Math.ceil((dimensional.attack.recovery * dimensional.dashCancelFrom) / STEP_SECONDS));
    tap('dash');
    expect(player.state).toBe('dash');
  });

  it('no ar ele flutua: não sobe nem cai na preparação', () => {
    const { vitals, tap, step, body, player } = arena();
    vitals.gainFervor(40);
    tap('jump');
    step(10);
    tap('dimensional');
    const y = body.y;
    step(24);
    expect(player.action?.phase).toBe('windup');
    expect(body.y).toBe(y);
  });
});

describe('aparo', () => {
  it('na hora certa não leva dano, atordoa e garante um contra-ataque crítico', () => {
    const { tap, until, dummy, log, vitals, hits, step } = arena({ armed: true, distance: 30 });
    until(() => dummy.attackPhase === 'windup');
    step(Math.round(trainingDummyConfig.attack.windup / STEP_SECONDS) - 4);
    tap('parry');
    until(() => log.includes('aparo'), 15);
    expect([vitals.health.current, dummy.state]).toEqual([100, 'stunned']);
    tap('attack');
    until(() => hits.length > 0);
    expect(hits[0]).toMatchObject({ amount: 16, critical: true });
    step(20);
    tap('attack');
    until(() => hits.length > 1);
    expect(hits[1]!.critical).toBe(false);
  });

  it('o boneco armado espera você se posicionar antes de atacar', () => {
    const { dummy, body, step } = arena({ armed: true, distance: 300 });
    step(200);
    body.x = 270;
    step(Math.round(trainingDummyConfig.attackDelay / STEP_SECONDS) - 3);
    expect(dummy.state).toBe('idle');
    step(6);
    expect(dummy.state).toBe('attack');
  });

  it('cedo demais deixa vulnerável', () => {
    const { tap, step, player, vitals } = arena();
    tap('parry');
    step(Math.ceil(parry.window / STEP_SECONDS) + 1);
    expect(player.state).toBe('parry');
    expect(player.takeHit(incoming())).toBe('damaged' satisfies HitOutcome);
    expect(vitals.health.current).toBe(88);
  });
});

describe('levar dano', () => {
  it('dá 0,8 s de invencibilidade', () => {
    const { player, vitals, step } = arena();
    player.takeHit(incoming());
    expect(player.takeHit(incoming())).toBe('ignored');
    step(Math.round(playerRules.hurtInvulnerability / STEP_SECONDS) - 2);
    expect(player.takeHit(incoming())).toBe('ignored');
    step(3);
    expect(player.takeHit(incoming())).toBe('damaged');
    expect(vitals.health.current).toBe(76);
  });

  it('o dash atravessa o golpe', () => {
    const { player, tap } = arena();
    tap('dash');
    expect(player.takeHit(incoming())).toBe('ignored');
  });

  it('sem vida, morre uma vez e não aceita mais comandos', () => {
    const { player, tap, step, log } = arena();
    player.takeHit(incoming({ amount: 100 }));
    step(90);
    tap('attack');
    expect([player.state, player.takeHit(incoming())]).toEqual(['dead', 'ignored']);
    expect(log).toEqual(['morreu']);
  });
});

describe('postura e execução', () => {
  it('quebrar a postura abre a execução, que acerta com o jogador protegido', () => {
    const { vitals, tap, until, dummy, player, hits, log, step } = arena();
    for (let i = 0; i < 2; i++) {
      vitals.gainFervor(40);
      tap('dimensional');
      until(() => hits.length === i + 1);
      until(() => player.state === 'idle');
    }
    expect([dummy.state, log]).toEqual(['broken', ['postura']]);
    tap('attack');
    expect(player.state).toBe('execute');
    step(5);
    expect(player.takeHit(incoming())).toBe('ignored');
    until(() => hits.length === 3);
    expect(hits[2]).toMatchObject({ strength: 'execution', amount: combatConfig.execution.attack.damage });
    expect(dummy.state).toBe('fallen');
  });

  it('longe do alvo o botão faz um golpe comum', () => {
    const { tap, player, dummy, step } = arena({ distance: 200 });
    dummy.takeHit(incoming({ posture: 100 }));
    step();
    expect((dummy as Combatant).isExecutable).toBe(true);
    tap('attack');
    expect(player.state).toBe('attack');
  });
});
