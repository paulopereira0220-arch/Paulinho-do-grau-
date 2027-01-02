import { describe, expect, it } from 'vitest';
import { beelzebubConfigs, bossTalksConfig, type BeelzebubConfig } from '../src/data';
import { BeelzebubFly } from '../src/enemies/beelzebub/BeelzebubFly';
import { BeelzebubMan } from '../src/enemies/beelzebub/BeelzebubMan';
import atlas from '../src/enemies/beelzebub/images/beelzebub.json';
import { GameState } from '../src/services/GameState';
import { bossLines } from '../src/world/bossSpeech';
import { arena, FLOOR } from './arena';

const { man: MAN, fly: FLY } = beelzebubConfigs;
const only = (plan: BeelzebubConfig, names?: string[]) => ({
  ...plan,
  moves: names ? plan.moves.filter(({ name }) => names.includes(name)) : plan.moves,
});

/** A primeira forma a `distance` do Paulinho, já de pé, sabendo só os golpes `names`. */
function faceMan(distance: number, names?: string[], asleep = false) {
  let lord!: BeelzebubMan;
  const plan = { ...only(MAN, names), dormant: asleep ? MAN.dormant : null };
  const fight = arena((parts) => [
    (lord = new BeelzebubMan(plan, { ...parts, kind: 'beelzebub', x: 200 + distance, y: FLOOR })),
  ]);
  const said: string[] = [];
  fight.bus.on('boss:speak', ({ scene }) => said.push(scene));
  lord.rest = 0;
  return { ...fight, lord, said };
}
function faceFly(distance: number, names?: string[]) {
  let lord!: BeelzebubFly;
  const fight = arena((parts) => [
    (lord = new BeelzebubFly(only(FLY, names), { ...parts, kind: 'beelzebubFly', x: 200 + distance, y: FLOOR })),
  ]);
  lord.rest = 0;
  return { ...fight, lord };
}
const blow = (amount: number) => ({ amount, posture: 5, critical: false, strength: 'light', direction: 1 }) as const;

describe('Belzebu, primeira forma', () => {
  it('espera de joelhos, levanta, fala e só depois luta', () => {
    const far = faceMan(330, undefined, true);
    far.step(120);
    expect(far.lord.state).toBe('dormant');
    expect(far.said).toEqual([]);
    const { lord, said, until } = faceMan(200, undefined, true);
    until(() => lord.state === 'waking', 1);
    expect(lord.isAsleep).toBe(true);
    until(() => said.length > 0, 1);
    expect(said).toEqual(['meet']);
    until(() => lord.state === 'stalk', 2);
    expect(lord.isAsleep).toBe(false);
  });

  it.each(MAN.moves.map((move) => [move.name, move] as const))(
    'o golpe "%s" avisa antes e machuca quem fica parado',
    (name, move) => {
      const names = name === 'vanish' ? ['vanish', 'combo'] : [name];
      const { lord, until, vitals } = faceMan(Math.max(70, move.near + 24), names);
      until(() => lord.attackPhase === 'windup', 3);
      expect(vitals.health.current).toBe(vitals.health.max);
      expect(until(() => vitals.health.current < vitals.health.max, 7)).toBeGreaterThan(0.3);
    },
  );

  it('os três golpes seguidos batem sem passar por cima do Paulinho', () => {
    const { lord, player, until } = faceMan(80, ['combo']);
    until(() => lord.step === 3 && lord.attackPhase === 'recovery', 4);
    expect(lord.x).toBeGreaterThan(player.x + 20);
  });

  it('some numa nuvem de moscas e reaparece do outro lado do Paulinho', () => {
    const { lord, player, until } = faceMan(160, ['vanish', 'combo']);
    until(() => lord.isBuried, 3);
    expect(lord.takeHit(blow(50))).toBe('ignored');
    until(() => lord.state === 'strike', 2);
    expect(lord.x).toBeLessThan(player.x);
    expect(lord.facing).toBe(1);
  });

  it('as moscas perseguem, e a espada as desfaz', () => {
    const { lord, parts, step, until, player } = faceMan(260, ['swarm']);
    until(() => parts.projectiles.active.size > 0, 3);
    lord.rest = 99;
    const [fly] = [...parts.projectiles.active];
    expect(fly!.kind).toBe('fly');
    const aim = () => Math.atan2(player.y - 20 - fly!.y, player.x - fly!.x);
    const off = () => Math.abs(Math.atan2(fly!.velocityY!, fly!.velocityX) - aim()) % (Math.PI * 2);
    const before = off();
    step(40);
    expect(Math.min(off(), Math.PI * 2 - off())).toBeLessThanOrEqual(Math.min(before, Math.PI * 2 - before) + 0.05);
  });

  it('não morre: no fim da vida fala, passa o filme, muda de forma e a barra enche de novo', () => {
    const { lord, said, until, step, bus } = faceMan(200, ['combo']);
    const films: string[] = [];
    bus.on('film:play', ({ film }) => films.push(film));
    lord.takeHit(blow(99999));
    expect(lord.health.current).toBeCloseTo(MAN.maxHealth * MAN.change!.below);
    step();
    expect(lord.state).toBe('change');
    expect(lord.takeHit(blow(50))).toBe('ignored');
    until(() => said.length > 0, 2);
    expect(said).toEqual(['change']);
    expect(films).toEqual([]);
    until(() => films.length > 0, 1);
    expect(lord.changed).toBe(0);
    const low = lord.health.current;
    until(() => lord.health.current > low * 3, 5);
    until(() => lord.isGone, 3);
    expect(lord.health.current).toBe(lord.health.max);
    expect(lord.heir).toBe('beelzebubFly');
  });

  it('a transformação apaga as moscas que ainda voavam', () => {
    const { lord, parts, until, step } = faceMan(260, ['swarm']);
    until(() => parts.projectiles.active.size > 0, 3);
    lord.takeHit(blow(99999));
    step();
    expect(parts.projectiles.active.size).toBe(0);
  });
});

describe('Belzebu, a mosca', () => {
  it('vale 2.000 moedas; a primeira forma não dá nada', () => {
    expect([MAN.coins, FLY.coins]).toEqual([0, 2000]);
    expect(FLY.maxHealth).toBeGreaterThan(MAN.maxHealth);
  });

  it.each(FLY.moves.map((move) => [move.name, move] as const))(
    'o golpe "%s" avisa antes e machuca quem fica parado',
    (name, move) => {
      const { lord, until, vitals } = faceFly(Math.max(120, move.near + 40), [name]);
      until(() => lord.attackPhase === 'windup', 3);
      expect(vitals.health.current).toBe(vitals.health.max);
      expect(until(() => vitals.health.current < vitals.health.max, 8)).toBeGreaterThan(0.3);
    },
  );

  it('paira ao alcance da espada', () => {
    const { lord, step } = faceFly(175, ['spit']);
    lord.rest = 99;
    step(240);
    expect(FLOOR - lord.y).toBeGreaterThan(5);
    expect(FLOOR - lord.y).toBeLessThan(45);
  });

  it('quando despenca, fica presa no chão: é a hora de bater', () => {
    const { lord, until } = faceFly(120, ['plunge']);
    until(() => lord.state === 'plunge' && lord.step === 2, 4);
    expect(lord.y).toBeCloseTo(FLOOR, 0);
    expect(until(() => lord.state !== 'plunge', 3)).toBeGreaterThan(1);
  });

  it('o dash passa por dentro dela na travessia', () => {
    const { lord, until, tap, step, vitals, player } = faceFly(170, ['sweep']);
    until(() => lord.state === 'sweep' && lord.step === 1 && Math.abs(lord.x - player.x) < 128, 5);
    tap('dash');
    step(18);
    expect(vitals.health.current).toBe(vitals.health.max);
  });

  it('com metade da vida ruge uma vez e repete mais os golpes', () => {
    const { lord, until, parts } = faceFly(260, ['spit']);
    lord.takeHit(blow(lord.health.max / 2));
    until(() => lord.state === 'roar', 4);
    until(() => lord.state === 'stalk', 3);
    expect(lord.isEnraged).toBe(true);
    let shots = 0;
    parts.bus.on('enemy:shot', () => shots++);
    until(() => lord.attackPhase === 'windup', 4);
    until(() => lord.attackPhase === 'recovery', 4);
    expect(shots).toBeGreaterThan(lord.act.beats);
  });

  it('morre de verdade, com tempo para a cena inteira', () => {
    const { lord, until } = faceFly(175);
    lord.takeHit(blow(99999));
    expect(lord.health.isEmpty).toBe(true);
    expect(until(() => lord.isGone, 8)).toBeGreaterThan(atlas.fly.death.length * 0.06 + 1);
  });

  it('não para com golpes comuns nem pode ser agarrada', () => {
    const { lord } = faceFly(175);
    lord.takeHit(blow(10));
    expect(lord.state).not.toBe('hurt');
    expect(lord.canBeGrabbed()).toBe(false);
  });

  it('depois de matar, vai até o Paulinho e solta as moscas', () => {
    const { lord, until } = faceFly(300);
    lord.devour();
    until(() => lord.holdTime !== null, 3);
    expect(lord.state).toBe('devour');
  });
});

describe('falas do Belzebu', () => {
  it('conta tudo na primeira vez e depois só provoca', () => {
    const state = new GameState('S1');
    for (const scene of ['meet', 'change'] as const) {
      const first = bossLines(state, 'beelzebub', scene, true);
      expect(first.length).toBeGreaterThan(2);
      expect(first[0]!.who).toBe('beelzebub');
      expect(bossLines(state, 'beelzebub', scene, true)).toHaveLength(1);
    }
  });

  it('na sala de teste a conversa inteira se repete, sem marcar nada', () => {
    const state = new GameState('S1');
    bossLines(state, 'beelzebub', 'meet', false);
    expect(bossLines(state, 'beelzebub', 'meet', false).length).toBeGreaterThan(2);
    expect(state.progress.flags).toEqual([]);
  });

  it('as falas cabem no painel do celular', () => {
    for (const { lines } of bossTalksConfig) for (const { text } of lines) expect(text.length).toBeLessThan(125);
  });
});
