import { describe, expect, it } from 'vitest';
import { fiendConfigs, projectilesConfig, type FiendKind } from '../src/data';
import type { EnemyParts } from '../src/enemies/Enemy';
import { Fiend } from '../src/enemies/fiend/Fiend';
import { RUMBLE_TIME } from '../src/enemies/fiend/states/BurrowState';
import { arena, FLOOR } from './arena';

/** Um monstro parado a `distance` do Paulinho, que só sabe o golpe `only`. */
function face(kind: FiendKind, distance: number, only?: string, random = 0.5) {
  const config = fiendConfigs[kind];
  const moves = only ? config.moves.filter(({ name }) => name === only) : config.moves;
  const spawn = (parts: EnemyParts) => [
    new Fiend({ ...config, moves, dormant: null }, { ...parts, kind, x: 200 + distance, y: FLOOR }),
  ];
  let fiend!: Fiend;
  const fight = arena((parts) => spawn(parts).map((each) => (fiend = each)), { random });
  fiend.rest = 0;
  return { ...fight, fiend };
}
const blow = (amount: number, strength: 'light' | 'dimensional' = 'light') =>
  ({ amount, posture: 5, critical: false, strength, direction: 1 }) as const;

describe('monstros do Vale do Enxofre', () => {
  it.each(Object.entries(fiendConfigs))('%s: é muito mais forte que os do primeiro mundo', (_, config) => {
    expect(config.maxHealth).toBeGreaterThanOrEqual(80);
    expect(config.coins).toBe(10);
  });

  it.each(
    Object.entries(fiendConfigs).flatMap(([kind, { moves }]) =>
      moves.map((move) => [kind as FiendKind, move.name, move] as const),
    ),
  )('%s: o golpe "%s" avisa e machuca quem fica parado', (kind, name, move) => {
    const distance = Math.max(move.near + 4, Math.min(move.far, move.near + 40));
    const { fiend, until, vitals } = face(kind, distance, name);
    until(() => fiend.attackPhase === 'windup', 3);
    expect(vitals.health.current).toBe(vitals.health.max);
    expect(until(() => vitals.health.current < vitals.health.max, 5)).toBeGreaterThan(0.3);
  });

  it('o açougueiro não para com golpes comuns; o cão, sim', () => {
    const butcher = face('butcher', 60);
    butcher.fiend.takeHit(blow(10));
    expect(butcher.fiend.state).toBe('stalk');
    const hound = face('hound', 60);
    hound.fiend.takeHit(blow(10));
    expect(hound.fiend.state).toBe('hurt');
  });

  it('todos podem ser aparados e ficam atordoados', () => {
    const { fiend, tap, until, step } = face('butcher', 70, 'chop');
    until(() => fiend.attackPhase === 'windup' && fiend.attackProgress > 0.88, 3);
    tap('parry');
    step(12);
    expect(fiend.state).toBe('stunned');
    expect(fiend.isCounterOpen).toBe(true);
  });

  it('só podem ser agarrados com metade da vida', () => {
    const { fiend } = face('bones', 60);
    expect(fiend.canBeGrabbed(fiend.y)).toBe(false);
    fiend.takeHit(blow(fiend.health.max * 0.6));
    expect(fiend.isWeak).toBe(true);
    expect(fiend.canBeGrabbed(fiend.y)).toBe(true);
  });

  it('o esqueleto atira três caveiras, e a aparada volta', () => {
    const { fiend, parts, until, step } = face('bones', 200, 'skull');
    until(() => parts.projectiles.active.size > 0, 3);
    const shots = [...parts.projectiles.active];
    expect(shots.map(({ kind }) => kind)).toEqual(['skull', 'skull', 'skull']);
    // Já abertas, para a devolvida não bater nas outras.
    step(40);
    shots[1]!.onParried();
    const before = fiend.health.current;
    until(() => fiend.health.current < before, 4);
    expect(before - fiend.health.current).toBe(projectilesConfig.skull.returnDamage);
  });

  it('debaixo da terra ninguém acerta o verme, e ele sai onde o Paulinho está', () => {
    const { fiend, until, step, player, vitals, input } = face('worm', 200, 'burrow');
    until(() => fiend.isBuried, 3);
    expect(fiend.takeHit(blow(50))).toBe('ignored');
    // Ele para, o chão treme, e quem corre escapa.
    until(() => Math.abs(fiend.motor.velocityX) < 1 && fiend.step === 2, 4);
    input.press('right', 'toque');
    step(Math.ceil(RUMBLE_TIME * 60) + 12);
    expect(fiend.isBuried).toBe(false);
    expect(Math.abs(player.x - fiend.x)).toBeGreaterThan(40);
    expect(vitals.health.current).toBe(vitals.health.max);
  });

  it('a donzela de ferro não se fere e acorda com a pancada', () => {
    let worm!: Fiend;
    const { step, log } = arena((parts) => [
      (worm = new Fiend(fiendConfigs.worm, { ...parts, kind: 'worm', x: 600, y: FLOOR })),
    ]);
    step(60);
    expect(worm.state).toBe('dormant');
    expect(worm.takeHit(blow(40, 'dimensional'))).toBe('blocked');
    expect(worm.health.current).toBe(worm.health.max);
    step(60);
    expect(worm.isAsleep).toBe(false);
    expect(worm.shell).toEqual({ x: 600, y: FLOOR });
    expect(log).toEqual([]);
  });

  it('no máximo dois atacam ao mesmo tempo', () => {
    const pack: Fiend[] = [];
    const { step } = arena((parts) => {
      for (const distance of [60, 90, 120, 150])
        pack.push(new Fiend(fiendConfigs.hound, { ...parts, kind: 'hound', x: 200 + distance, y: FLOOR }));
      return pack;
    });
    for (let i = 0; i < 600; i++) {
      step();
      expect(pack.filter(({ attackPhase }) => attackPhase !== null).length).toBeLessThanOrEqual(2);
    }
  });
});
