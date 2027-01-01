import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { combatConfig } from '../src/data';
import type { Action } from '../src/input/actions';
import { createPlayer, FakeBody } from './helpers';

function hurtPlayer() {
  const body = new FakeBody();
  const game = createPlayer(body);
  game.vitals.damage(60);
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += STEP_SECONDS) {
      game.input.tick(STEP_SECONDS);
      game.player.fixedUpdate(STEP_SECONDS);
      body.step();
    }
  };
  const tap = (action: Action) => {
    game.input.press(action, action);
    run(0.05);
    game.input.release(action, action);
  };
  return { ...game, run, tap };
}
const { time, amount } = combatConfig.healing;

describe('frascos de cura', () => {
  it('curam no fim do gole e gastam uma carga', () => {
    const { vitals, run, tap, player } = hurtPlayer();
    tap('heal');
    expect(player.state).toBe('heal');
    run(time - 0.15);
    expect(vitals.flasks).toBe(2);
    run(0.2);
    expect(vitals.flasks).toBe(1);
    expect(vitals.health.current).toBe(40 + amount);
    expect(player.state).toBe('idle');
  });

  it('dash e dano interrompem sem gastar o frasco', () => {
    for (const interrupt of ['dash', 'hit'] as const) {
      const { vitals, run, tap, player } = hurtPlayer();
      tap('heal');
      run(0.3);
      if (interrupt === 'dash') tap('dash');
      else player.takeHit({ amount: 5, posture: 0, critical: false, strength: 'light', direction: 1 });
      run(1);
      expect(vitals.flasks).toBe(2);
      expect(vitals.health.current).toBe(interrupt === 'dash' ? 40 : 35);
    }
  });

  it('não bebe com a vida cheia nem sem frascos', () => {
    const full = hurtPlayer();
    full.vitals.rest();
    full.tap('heal');
    expect(full.player.state).toBe('idle');
    const dry = hurtPlayer();
    for (let i = 0; i < 2; i++) {
      dry.tap('heal');
      dry.run(1);
      dry.vitals.damage(40);
    }
    dry.tap('heal');
    expect(dry.player.state).toBe('idle');
    expect(dry.vitals.flasks).toBe(0);
  });
});

describe('espinhos', () => {
  it('tiram 15 de vida e podem matar', () => {
    const { vitals, player } = hurtPlayer();
    player.touchSpikes();
    expect(vitals.health.current).toBe(25);
    expect(player.state).toBe('hurt');
    player.touchSpikes();
    player.touchSpikes();
    expect(player.state).toBe('dead');
  });
});
