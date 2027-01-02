import { describe, expect, it } from 'vitest';
import { combatConfig, fiendConfigs, projectilesConfig, type FiendKind } from '../src/data';
import type { EnemyParts } from '../src/enemies/Enemy';
import { Fiend } from '../src/enemies/fiend/Fiend';
import bat from '../src/enemies/fiend/images/bat.json';
import minotaur from '../src/enemies/fiend/images/minotaur.json';
import werewolf from '../src/enemies/fiend/images/werewolf.json';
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

describe('monstros do Vale do Enxofre e do Vômito do Belzebu', () => {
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

  it.each(Object.keys(fiendConfigs) as FiendKind[])(
    '%s: uma sequência de três golpes enche a barra amarela, sem matar',
    (kind) => {
      const { fiend } = face(kind, 60);
      expect(fiend.grabReady).toBe(0);
      expect(fiend.canBeGrabbed(fiend.y)).toBe(false);
      const [first, second, third] = combatConfig.sword.combo;
      for (const { damage } of [first!, second!]) fiend.takeHit(blow(damage));
      expect(fiend.grabReady).toBeGreaterThan(0.5);
      expect(fiend.canBeGrabbed(fiend.y)).toBe(false);
      fiend.takeHit(blow(third!.damage));
      expect(fiend.grabReady).toBe(1);
      expect(fiend.canBeGrabbed(fiend.y)).toBe(true);
      expect(fiend.health.current).toBeGreaterThan(fiend.health.max / 3);
    },
  );

  it('quebrar a postura também enche a barra amarela', () => {
    const { fiend } = face('worm', 60);
    fiend.takeHit({ ...blow(1), posture: 999 });
    expect(fiend.state).toBe('broken');
    expect(fiend.canBeGrabbed(fiend.y)).toBe(true);
  });

  it('em monstro largo a mão alcança a borda do corpo, e não só o meio', () => {
    const { reach } = combatConfig.grab;
    const grabs = (kind: FiendKind, distance: number) => {
      const { fiend, tap, step } = face(kind, distance);
      fiend.takeHit({ ...blow(1), posture: 999 });
      fiend.motor.velocityX = 0;
      step(2);
      tap('grab');
      step(2);
      return fiend.state === 'grabbed';
    };
    expect(grabs('bat', reach + 8)).toBe(true);
    expect(grabs('bat', reach + 16)).toBe(false);
  });

  it('apertar Agarrar no meio de um golpe emenda o agarrão', () => {
    const { fiend, tap, step } = face('butcher', 30);
    fiend.takeHit({ ...blow(40), posture: 0 });
    tap('attack');
    step(2);
    tap('grab');
    step(20);
    expect(fiend.state).toBe('grabbed');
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

  it('o lobisomem dá duas garradas seguidas', () => {
    const { fiend, until, step, vitals } = face('werewolf', 70, 'claw');
    until(() => fiend.attackPhase === 'active', 3);
    expect(fiend.step).toBe(1);
    until(() => fiend.step === 2, 1);
    step(20);
    expect(vitals.health.current).toBeLessThan(vitals.health.max);
  });

  it('o salto do lobisomem só machuca na descida, e ele cai com as garras no alvo', () => {
    const { fiend, until, vitals, player } = face('werewolf', 170, 'leap');
    until(() => fiend.isAirborne, 3);
    let top = fiend.y;
    until(() => {
      top = Math.min(top, fiend.y);
      return vitals.health.current < vitals.health.max;
    }, 2);
    // Já passou do alto do salto, que tem a altura do GIF do dono.
    expect(fiend.motor.velocityY).toBeGreaterThan(0);
    expect(FLOOR - top).toBeGreaterThan(50);
    expect(FLOOR - top).toBeLessThan(58);
    until(() => !fiend.isAirborne, 2);
    expect(Math.abs(fiend.x - player.x)).toBeGreaterThan(40);
  });

  it('o morcego levanta voo e paira ao alcance da espada', () => {
    const { fiend, step } = face('bat', 120);
    step(120);
    fiend.rest = 99;
    step(240);
    expect(fiend.motor.flying).toBe(true);
    expect(FLOOR - fiend.y).toBeGreaterThan(20);
    expect(FLOOR - fiend.y).toBeLessThan(44);
  });

  it('o morcego recua subindo, mergulha, rasga rente ao chão e volta a voar', () => {
    const { fiend, until, player } = face('bat', 120, 'swoop');
    until(() => fiend.attackPhase === 'windup', 4);
    const [distance, height] = [Math.abs(fiend.x - player.x), FLOOR - fiend.y];
    until(() => fiend.attackPhase === 'active', 2);
    expect(Math.abs(fiend.x - player.x)).toBeGreaterThan(distance + 20);
    expect(FLOOR - fiend.y).toBeGreaterThan(height + 10);
    let low = Infinity;
    until(() => {
      low = Math.min(low, FLOOR - fiend.y);
      return fiend.state === 'stalk';
    }, 3);
    expect(low).toBeLessThan(8);
    expect(fiend.motor.flying).toBe(true);
  });

  it('preso entre o Paulinho e a parede, o morcego sai pelo lado aberto e ataca', () => {
    let cornered!: Fiend;
    const world = arena((parts) => [
      (cornered = new Fiend(fiendConfigs.bat, { ...parts, kind: 'bat', x: 50, y: FLOOR })),
    ]);
    world.body.x = 72;
    world.until(() => cornered.state === 'swoop', 6);
    expect(cornered.x).toBeGreaterThan(world.player.x);
  });

  it('um golpe não derruba o morcego; quebrar a postura, sim, e depois ele levanta voo', () => {
    const { fiend, until, step } = face('bat', 120);
    fiend.rest = 9;
    step(90);
    fiend.takeHit(blow(5));
    expect([fiend.state, fiend.motor.flying]).toEqual(['hurt', true]);
    fiend.takeHit({ ...blow(5), posture: 999 });
    expect([fiend.state, fiend.motor.flying]).toEqual(['broken', false]);
    step(60);
    expect(fiend.y).toBe(FLOOR);
    until(() => FLOOR - fiend.y > 20, 5);
    expect(fiend.motor.flying).toBe(true);
  });

  it('a machadada do minotauro avisa por bastante tempo e acerta longe, mas não nas costas', () => {
    const { fiend, until, vitals } = face('minotaur', 95, 'chop');
    until(() => fiend.attackPhase === 'windup', 3);
    let warned = 0;
    until(() => {
      warned++;
      return fiend.attackPhase === 'active';
    }, 2);
    expect(warned / 60).toBeGreaterThan(0.7);
    until(() => vitals.health.current < vitals.health.max, 1);

    const dodged = face('minotaur', 60, 'chop');
    dodged.until(() => dodged.fiend.attackPhase === 'windup', 3);
    dodged.body.x = dodged.fiend.x + 70;
    dodged.until(() => dodged.fiend.attackPhase === null, 4);
    expect(dodged.vitals.health.current).toBe(dodged.vitals.health.max);
  });

  it('o salto do minotauro tem a altura do GIF, e o machado crava no alvo', () => {
    const { fiend, until, vitals, player } = face('minotaur', 190, 'leap');
    until(() => fiend.isAirborne, 3);
    let top = fiend.y;
    until(() => {
      top = Math.min(top, fiend.y);
      return !fiend.isAirborne;
    }, 2);
    expect(FLOOR - top).toBeGreaterThan(56);
    expect(FLOOR - top).toBeLessThan(64);
    expect(vitals.health.current).toBeLessThan(vitals.health.max);
    expect(Math.abs(fiend.x - player.x)).toBeGreaterThan(50);
  });

  it('golpe comum não interrompe o minotauro; quebrar a postura, sim', () => {
    const { fiend, until } = face('minotaur', 90, 'chop');
    until(() => fiend.attackPhase === 'windup', 3);
    fiend.takeHit(blow(5));
    expect(fiend.attackPhase).toBe('windup');
    fiend.takeHit({ ...blow(5), posture: 999 });
    expect([fiend.state, fiend.isWeak]).toEqual(['broken', true]);
  });

  it.each(Object.entries({ werewolf, bat, minotaur }))(
    '%s: os quadros cabem na folha e no quadro inteiro',
    (kind, art) => {
      const { width, height, cells, anims } = art;
      for (const [x, y, w, h, left, top] of cells as [number, number, number, number, number, number][]) {
        expect(Math.min(x, y, left, top)).toBeGreaterThanOrEqual(0);
        expect(left + w).toBeLessThanOrEqual(width);
        expect(top + h).toBeLessThanOrEqual(height);
      }
      for (const list of Object.values(anims)) for (const index of list) expect(cells[index]).toBeDefined();
      // Todos os quadros da morte do GIF do dono. No do minotauro, os 7 primeiros são ele parado.
      expect(anims.death.length).toBe({ werewolf: 39, bat: 44, minotaur: 37 }[kind]);
    },
  );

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
