import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { combatConfig, playerConfig } from '../src/data';
import type { Action } from '../src/input/actions';
import { HUD_ABILITIES, type HudAbility } from '../src/player/waits';
import { createPlayer, FakeBody } from './helpers';

function use(action: Action) {
  const body = new FakeBody();
  const { input, player, vitals } = createPlayer(body);
  vitals.damage(50);
  vitals.gainFervor(100);
  const step = () => {
    input.tick(STEP_SECONDS);
    player.fixedUpdate(STEP_SECONDS);
    body.step();
  };
  for (let i = 0; i < 5; i++) step();
  input.press(action, 'test');
  step();
  input.release(action, 'test');
  const busy = () => HUD_ABILITIES.filter((ability) => player.waits[ability].left > 0);
  return { player, step, busy };
}

const { sword, parry, dimensional, healing } = combatConfig;
const length = (timing: { windup: number; active: number; recovery: number }) =>
  timing.windup + timing.active + timing.recovery;

describe('tempo das habilidades na barra de baixo', () => {
  it.each<[HudAbility, number]>([
    ['heal', healing.time],
    ['attack', length(sword.combo[0]!)],
    ['parry', parry.window + parry.recovery],
    ['dash', playerConfig.dash.cooldown],
    ['dimensional', length(dimensional.attack)],
  ])('%s conta até zero e só ela', (ability, total) => {
    const { player, step, busy } = use(ability);
    expect(busy()).toEqual([ability]);
    expect(player.waits[ability].total).toBeCloseTo(total);
    let last = player.waits[ability].left;
    expect(last).toBeGreaterThan(total - 3 * STEP_SECONDS);
    for (let t = 0; t < total; t += STEP_SECONDS) {
      step();
      expect(player.waits[ability].left).toBeLessThanOrEqual(last);
      last = player.waits[ability].left;
    }
    step();
    expect(busy()).toEqual([]);
  });
});
