import { describe, expect, it } from 'vitest';
import { projectilesConfig, widowConfig } from '../src/data';
import { SCREAM_AT } from '../src/effects/meltTimes';
import { Widow } from '../src/enemies/widow/Widow';
import { arena, FLOOR } from './arena';

/** A Viúva a `distance` do Paulinho, sabendo só os golpes `only`. */
function face(distance: number, only?: string[], enraged = false) {
  const moves = only ? widowConfig.moves.filter(({ name }) => only.includes(name)) : widowConfig.moves;
  let widow!: Widow;
  const fight = arena((parts) => [
    (widow = new Widow(
      { ...widowConfig, moves, dormant: null },
      { ...parts, kind: 'widow', x: 200 + distance, y: FLOOR },
    )),
  ]);
  widow.isEnraged = enraged;
  widow.rest = 0;
  return { ...fight, widow };
}
const blow = (amount: number) => ({ amount, posture: 5, critical: false, strength: 'light', direction: 1 }) as const;

describe('Viúva do Enxofre', () => {
  it('tem mais golpes e mais vida que o primeiro chefe, e vale 2.000 moedas', () => {
    expect(widowConfig.moves.length).toBe(10);
    expect(widowConfig.maxHealth).toBeGreaterThan(420);
    expect(widowConfig.coins).toBe(2000);
  });

  it.each(widowConfig.moves.map((move) => [move.name, move] as const))(
    'o golpe "%s" avisa antes e machuca quem fica parado',
    (name, move) => {
      const distance = Math.max(move.near + 4, Math.min(move.far, move.near + 70));
      const { widow, until, vitals } = face(distance, [name], true);
      until(() => widow.attackPhase === 'windup', 3);
      expect(vitals.health.current).toBe(vitals.health.max);
      expect(until(() => vitals.health.current < vitals.health.max, 6)).toBeGreaterThan(0.3);
    },
  );

  it('o cabelo puxa o Paulinho para perto dela', () => {
    const { widow, until, step, vitals, player } = face(140, ['lash']);
    until(() => vitals.health.current < vitals.health.max, 4);
    const before = Math.abs(widow.x - player.x);
    step(10);
    expect(Math.abs(widow.x - player.x)).toBeLessThan(before);
  });

  it('a poça queima de novo quem continua em cima, e depois seca', () => {
    const { widow, parts, player, until, step, vitals } = face(500, ['claw']);
    widow.rest = 99;
    parts.projectiles.spill(widow, player.x, FLOOR, 0, 1);
    until(() => vitals.health.current < vitals.health.max, 2);
    const first = vitals.health.current;
    until(() => vitals.health.current < first, 3);
    step(Math.ceil(projectilesConfig.puddle.life * 60) + 5);
    expect([...parts.projectiles.active].filter(({ kind }) => kind === 'puddle')).toEqual([]);
  });

  it('quem sai de baixo da gota não se fere', () => {
    const { widow, parts, player, input, step, vitals } = face(500, ['claw']);
    widow.rest = 99;
    parts.projectiles.drip(widow, player.x, FLOOR, 0, 14);
    input.press('left', 'toque');
    step(120);
    expect(vitals.health.current).toBe(vitals.health.max);
  });

  it('com metade da vida ruge uma vez e libera os golpes de fúria', () => {
    const { widow, until, step } = face(150, ['scream']);
    step(60);
    expect(widow.attackPhase).toBeNull();
    widow.takeHit(blow(widow.health.max / 2));
    until(() => widow.state === 'roar', 2);
    until(() => widow.state !== 'roar', 2);
    expect(widow.isEnraged).toBe(true);
    until(() => widow.attackPhase === 'windup', 4);
    expect(widow.move.name).toBe('scream');
  });

  it('não para com golpes comuns nem pode ser agarrada, mesmo fraca', () => {
    const { widow } = face(150);
    widow.takeHit(blow(widow.health.max - 1));
    expect(widow.state).not.toBe('hurt');
    expect(widow.canBeGrabbed()).toBe(false);
  });

  it('as garras podem ser aparadas', () => {
    const { widow, tap, until, step } = face(120, ['claw']);
    until(() => widow.attackPhase === 'windup' && widow.attackProgress > 0.9, 3);
    tap('parry');
    step(14);
    expect(widow.state).toBe('stunned');
  });

  it('depois de matar, vai até o Paulinho e o segura pela cena inteira', () => {
    const { widow, until, step } = face(300);
    widow.devour();
    until(() => widow.holdTime !== null, 3);
    step(Math.ceil(SCREAM_AT * 60));
    expect(widow.state).toBe('devour');
    expect(widow.attackPhase).toBeNull();
  });

  it('o jato passa por cima de quem está perto e fere onde cai', () => {
    const near = face(300, ['vomit']);
    near.until(() => near.widow.attackPhase === 'active', 3);
    near.body.x = near.widow.x - 170;
    near.until(() => near.widow.attackPhase === 'recovery', 3);
    expect(near.vitals.health.current).toBe(near.vitals.health.max);
    const far = face(345, ['vomit']);
    far.until(() => far.widow.attackPhase === 'recovery', 4);
    expect(far.vitals.health.current).toBeLessThan(far.vitals.health.max);
  });

  it('os espinhos saem em fila: o mais longe demora mais', () => {
    const time = (distance: number) => {
      const { widow, until, vitals } = face(distance, ['spikes']);
      until(() => widow.attackPhase === 'active', 3);
      return until(() => vitals.health.current < vitals.health.max, 2);
    };
    expect(time(350)).toBeGreaterThan(time(110) + 0.15);
  });
});
