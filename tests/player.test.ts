import { describe, expect, it } from 'vitest';
import type { AbilityId } from '../src/abilities/abilities';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { playerConfig } from '../src/data';
import type { Action } from '../src/input/actions';
import { createPlayer, FakeBody } from './helpers';

const TILE = 16;

function setup(abilities: AbilityId[] = []) {
  const body = new FakeBody();
  const { bus, input, player } = createPlayer(body, abilities);
  const events: string[] = [];
  bus.on('player:jumped', ({ double }) => events.push(double ? 'pulo duplo' : 'pulo'));
  bus.on('player:dashed', () => events.push('dash'));
  bus.on('player:landed', () => events.push('chão'));
  let top = 0;
  const step = (times = 1) => {
    for (let i = 0; i < times; i++) {
      input.tick(STEP_SECONDS);
      player.fixedUpdate(STEP_SECONDS);
      body.step();
      top = Math.min(top, body.y);
    }
  };
  const tap = (action: Action) => {
    input.press(action, 'toque');
    step();
    input.release(action, 'toque');
  };
  const untilFalling = () => {
    while (player.state !== 'fall') step();
  };
  step();
  return { bus, input, body, player, events, step, tap, untilFalling, height: () => -top };
}

describe('correr', () => {
  it('chega à velocidade definida, para rápido e vira para o lado certo', () => {
    const { input, body, player, step } = setup();
    input.press('left', 'd');
    step(10);
    const before = body.x;
    step(60);
    expect(body.x - before).toBeCloseTo(-playerConfig.runSpeed, 3);
    expect(player.facing).toBe(-1);
    input.release('left', 'd');
    const released = body.x;
    step(20);
    expect(Math.abs(body.x - released)).toBeLessThan(TILE / 2);
    expect(player.state).toBe('idle');
  });
});

describe('pulo', () => {
  it('segurando o botão, sobe a altura do JSON e fica abaixo de 6 tiles', () => {
    const { input, step, height } = setup();
    input.press('jump', 'd');
    step(120);
    expect(height()).toBeGreaterThan(playerConfig.jumpHeight);
    expect(height()).toBeCloseTo(playerConfig.jumpHeight + playerConfig.jumpClearance, 0);
    expect(height()).toBeLessThan(6 * TILE);
  });

  it('chega ao topo no tempo definido e cai mais rápido do que sobe', () => {
    const { input, body, step } = setup();
    input.press('jump', 'd');
    const heights: number[] = [];
    do {
      step();
      heights.push(body.y);
    } while (!body.onFloor);
    const topStep = heights.indexOf(Math.min(...heights)) + 1;
    expect(topStep * STEP_SECONDS).toBeCloseTo(playerConfig.timeToApex, 1);
    expect(heights.length - topStep).toBeLessThan(topStep);
  });

  it('um toque rápido faz um pulo baixo, mas não minúsculo', () => {
    const { tap, step, height } = setup();
    tap('jump');
    step(60);
    expect(height()).toBeGreaterThan(1.5 * TILE);
    expect(height()).toBeLessThan(3 * TILE);
  });

  it('segurar o botão não repete o pulo', () => {
    const { input, events, step } = setup();
    input.press('jump', 'd');
    step(240);
    expect(events).toEqual(['pulo', 'chão']);
  });

  it('coyote time: pula logo depois de sair da borda, mas não muito depois', () => {
    for (const [steps, jumps] of [
      [4, true],
      [9, false],
    ] as const) {
      const { body, events, step, tap } = setup();
      body.floor = Infinity;
      step(steps);
      tap('jump');
      expect(events.includes('pulo'), `${steps} passos`).toBe(jumps);
    }
  });

  it('buffer: apertar um pouco antes de tocar o chão pula ao chegar; muito antes, não', () => {
    for (const [stepsBefore, jumps] of [
      [5, 2],
      [12, 1],
    ] as const) {
      const reference = setup();
      reference.tap('jump');
      let airSteps = 0;
      while (!reference.body.onFloor) {
        reference.step();
        airSteps++;
      }
      const { tap, step, events } = setup();
      tap('jump');
      step(airSteps - stepsBefore);
      tap('jump');
      step(30);
      expect(events.filter((event) => event === 'pulo').length, `${stepsBefore} passos`).toBe(jumps);
    }
  });
});

describe('pulo duplo', () => {
  const highest = (abilities: AbilityId[]) => {
    const run = setup(abilities);
    run.input.press('jump', 'a');
    run.untilFalling();
    run.input.release('jump', 'a');
    run.input.press('jump', 'b');
    run.step(120);
    return run;
  };

  it('só funciona depois de desbloqueado', () => {
    expect(highest([]).events).toEqual(['pulo', 'chão']);
    expect(highest(['doubleJump']).events).toEqual(['pulo', 'pulo duplo', 'chão']);
  });

  it('passa de 6 tiles e fica perto de 7', () => {
    const height = highest(['doubleJump']).height();
    expect(height).toBeGreaterThan(6 * TILE + 8);
    expect(height).toBeLessThan(7.5 * TILE);
  });

  it('o segundo toque ainda vale se chegar um instante depois de pousar', () => {
    const late = (wait: number) => {
      const { tap, step, events } = setup(['doubleJump']);
      tap('jump');
      for (let i = 0; i < 120 && !events.includes('chão'); i++) step();
      step(wait);
      tap('jump');
      step(5);
      return events.at(-1);
    };
    expect(late(1)).toBe('pulo duplo');
    expect(late(6)).toBe('pulo duplo');
    expect(late(14)).toBe('pulo');
  });

  it('só um por salto, e volta ao tocar o chão', () => {
    const { tap, step, events } = setup(['doubleJump']);
    for (let i = 0; i < 2; i++) {
      tap('jump');
      step(12);
      tap('jump');
      step(3);
      tap('jump');
      step(90);
    }
    expect(events).toEqual(['pulo', 'pulo duplo', 'chão', 'pulo', 'pulo duplo', 'chão']);
  });
});

describe('dash', () => {
  const { distance, duration, invulnerability, cooldown } = playerConfig.dash;
  const steps = (seconds: number) => Math.round(seconds / STEP_SECONDS);

  it('anda a distância do JSON no tempo do JSON', () => {
    const { body, player, tap, step } = setup();
    tap('dash');
    let count = 1;
    let last = body.x;
    while (player.state === 'dash') {
      last = body.x;
      step();
      count++;
    }
    expect(last).toBeCloseTo(distance, 3);
    expect(Math.abs(count - 1 - duration / STEP_SECONDS)).toBeLessThan(1);
  });

  it('fica invencível só durante o tempo definido', () => {
    const { player, tap, step } = setup();
    tap('dash');
    expect(player.isInvulnerable).toBe(true);
    step(steps(invulnerability) - 2);
    expect(player.isInvulnerable).toBe(true);
    step(3);
    expect(player.isInvulnerable).toBe(false);
  });

  it('respeita a recarga', () => {
    const { events, tap, step } = setup();
    tap('dash');
    step(steps(duration) + 2);
    tap('dash');
    step(1);
    expect(events).toEqual(['dash']);
    step(steps(cooldown));
    tap('dash');
    expect(events).toEqual(['dash', 'dash']);
  });

  it('no ar não perde altura e só acontece uma vez por salto', () => {
    const { input, body, events, tap, step, untilFalling } = setup();
    input.press('jump', 'a');
    untilFalling();
    body.floor = Infinity;
    const y = body.y;
    tap('dash');
    step(steps(duration) - 2);
    expect(body.y).toBeCloseTo(y, 3);
    step(steps(cooldown));
    tap('dash');
    expect(events.filter((event) => event === 'dash')).toHaveLength(1);
  });

  it('vai para o lado apertado, e pular interrompe o dash no chão', () => {
    const { input, body, player, events, tap, step } = setup();
    input.press('left', 'd');
    tap('dash');
    step(3);
    expect(body.x).toBeLessThan(-15);
    tap('jump');
    expect(player.state).toBe('jump');
    expect(events).toEqual(['dash', 'pulo']);
  });
});

describe('alcance em tiles (regras de level design)', () => {
  const reach = (withDash: boolean) => {
    const { input, body, step, untilFalling, tap } = setup();
    input.press('right', 'd');
    step(20);
    const start = body.x;
    input.press('jump', 'a');
    step();
    untilFalling();
    if (withDash) tap('dash');
    while (!body.onFloor) step();
    return (body.x - start) / TILE;
  };

  it('o pulo passa vão de 5 tiles; com dash passa de 9', () => {
    expect(reach(false)).toBeGreaterThan(5.5);
    expect(reach(false)).toBeLessThan(8);
    expect(reach(true)).toBeGreaterThan(9.5);
  });
});
