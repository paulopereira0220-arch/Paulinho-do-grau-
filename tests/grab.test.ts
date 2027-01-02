import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { gripPoint, LAST_SLAM, liftAt, UPRIGHT, victimPose } from '../src/core/combat/grabScript';
import { bellRingerConfig, combatConfig, hereticConfig, impConfig, shieldBearerConfig } from '../src/data';
import { BellRinger } from '../src/enemies/bell-ringer/BellRinger';
import type { EnemyParts } from '../src/enemies/Enemy';
import { Imp } from '../src/enemies/imp/Imp';
import { ShieldBearer } from '../src/enemies/shield-bearer/ShieldBearer';
import { createPlayer, enemyParts, FakeBody } from './helpers';

const { grab } = combatConfig;

/** Paulinho em x = 0 e um inimigo em `x`, sobre um chão plano. */
function stage(
  x: number,
  kind: 'imp' | 'heretic' | 'shield' | 'demon' = 'imp',
  y = 0,
  changes: Partial<EnemyParts> = {},
) {
  const body = new FakeBody();
  const world = createPlayer(body);
  const bodies: FakeBody[] = [body];
  const parts = enemyParts(world, x, y, {
    createBody: (bx, by) => {
      const made = Object.assign(new FakeBody(), { x: bx, y: by });
      bodies.push(made);
      return made;
    },
    ...changes,
  });
  const enemy = {
    imp: () => new Imp(impConfig, parts, false),
    heretic: () => new Imp(hereticConfig, parts, true),
    shield: () => new ShieldBearer(shieldBearerConfig, parts),
    demon: () => new BellRinger({ ...bellRingerConfig, dormant: null }, parts),
  }[kind]();
  const events: string[] = [];
  world.bus.on('grab:cut', () => events.push('corte'));
  world.bus.on('grab:slam', ({ last }) => events.push(last ? 'fim' : 'pancada'));
  world.bus.on('enemy:died', () => events.push('morreu'));
  const step = (seconds: number) => {
    for (let t = 0; t < seconds - STEP_SECONDS / 2; t += STEP_SECONDS) {
      world.input.tick(STEP_SECONDS);
      world.player.fixedUpdate(STEP_SECONDS);
      enemy.fixedUpdate(STEP_SECONDS);
      for (const each of bodies) each.step();
    }
  };
  const press = () => {
    world.input.press('grab', 'test');
    step(STEP_SECONDS);
    world.input.release('grab', 'test');
  };
  step(STEP_SECONDS * 3);
  return { ...world, body, enemy, events, step, press };
}

describe('agarrão', () => {
  it.each(['imp', 'heretic', 'shield'] as const)('corta as pernas, bate a cara no chão e mata: %s', (kind) => {
    const { player, enemy, events, press, step } = stage(40, kind, kind === 'heretic' ? -40 : 0);
    press();
    expect(player.state).toBe('grab');
    expect(enemy.state).toBe('grabbed');
    step(grab.time + 0.05);
    expect(events[0]).toBe('corte');
    expect(events.filter((name) => name === 'pancada')).toHaveLength(grab.slams.length - 1);
    expect(events).toContain('fim');
    expect(events.filter((name) => name === 'morreu')).toHaveLength(1);
    expect(enemy.health.isEmpty).toBe(true);
    expect(player.state).toBe('idle');
  });

  it('o escudo levantado não protege, e o inimigo recua até o lugar certo', () => {
    const { player, enemy, press, step } = stage(25, 'shield');
    press();
    step(grab.cutAt);
    expect(enemy.x - player.x).toBeCloseTo(grab.distance, 0);
    expect(enemy.facing).toBe(-1);
  });

  it('com parede atrás do inimigo, quem recua é o Paulinho', () => {
    const wall = { solidAt: (x: number, y: number) => y >= 0 || x > 50 };
    const { player, enemy, press, step } = stage(35, 'imp', 0, wall);
    press();
    step(grab.cutAt);
    expect(enemy.x).toBeLessThan(50);
    expect(enemy.x - player.x).toBeCloseTo(grab.distance, 0);
  });

  it('ninguém machuca o Paulinho durante a cena nem logo depois', () => {
    const { player, vitals, press, step } = stage(40);
    press();
    const before = vitals.health.current;
    for (let t = 0; t < grab.time + grab.safeTime - 0.1; t += 0.1) {
      expect(player.takeHit({ amount: 10, posture: 0, critical: false, strength: 'light', direction: -1 })).toBe(
        'ignored',
      );
      step(0.1);
    }
    expect(vitals.health.current).toBe(before);
  });

  it('pega quem está colado atrás e vira o corpo', () => {
    const { player, enemy, press } = stage(-25);
    press();
    expect(enemy.state).toBe('grabbed');
    expect(player.facing).toBe(-1);
  });

  it('no vazio só estica a mão e não gasta a espera', () => {
    const { player, enemy, events, press, step } = stage(300);
    press();
    expect(player.state).toBe('grab');
    expect(player.grab?.captive).toBeNull();
    step(grab.missTime + 0.03);
    expect(player.state).toBe('idle');
    expect(player.waits.grab.left).toBe(0);
    expect(enemy.health.current).toBe(enemy.health.max);
    expect(events).toEqual([]);
  });

  it('o demônio é grande demais', () => {
    const { player, enemy, press } = stage(40, 'demon');
    press();
    expect(player.grab?.captive).toBeNull();
    expect(enemy.health.current).toBe(enemy.health.max);
  });

  it('não pega quem está sobre um buraco ou alto demais', () => {
    expect(stage(40, 'imp', 0, { solidAt: () => false }).enemy.canBeGrabbed(0)).toBe(false);
    expect(stage(40, 'heretic', -140).enemy.canBeGrabbed(0)).toBe(false);
  });

  it('depois da cena precisa esperar, e o botão não faz nada até lá', () => {
    const { player, press, step } = stage(40);
    press();
    expect(player.waits.grab).toEqual({ left: grab.cooldown, total: grab.cooldown });
    step(grab.time + 0.05);
    press();
    expect(player.state).toBe('idle');
    step(grab.cooldown);
    expect(player.waits.grab.left).toBe(0);
    press();
    expect(player.state).toBe('grab');
  });

  it('se a cena for interrompida, quem já estava preso não escapa', () => {
    const { player, enemy, press, step } = stage(40);
    press();
    step(0.6);
    player.touchSpikes();
    expect(player.state).toBe('hurt');
    expect(enemy.health.isEmpty).toBe(true);
  });
});

describe('movimento da cena', () => {
  it('a cabeça está no chão em cada pancada e no alto entre elas', () => {
    let from = grab.fallenAt;
    for (const at of grab.slams) {
      expect(liftAt(at - 0.001)).toBeLessThan(0.05);
      expect(Math.max(...[0.5, 0.6, 0.7].map((part) => liftAt(from + (at - from) * part)))).toBeGreaterThan(0.9);
      from = at;
    }
    expect(victimPose(LAST_SLAM, 12, UPRIGHT).tilt).toBeCloseTo(Math.PI / 2);
  });

  it('antes do corte ele está de pé, e a mão nunca fica embaixo do chão', () => {
    expect(victimPose(0, 12, UPRIGHT)).toEqual({ hip: { x: -0, y: -12 }, tilt: 0 });
    for (let t = grab.fallenAt; t < grab.time; t += 0.02) expect(gripPoint(t, UPRIGHT).y).toBeLessThan(0);
  });

  it('os momentos vêm em ordem', () => {
    const order = [grab.cutAt, grab.fallenAt, ...grab.slams, grab.time];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
