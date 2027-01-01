import { describe, expect, it } from 'vitest';
import { FixedStepper } from '../src/core/FixedStepper';
import { StateMachine, type State } from '../src/core/state-machine/StateMachine';
import { viewSize } from '../src/core/viewSize';
import { num, obj } from '../src/data/schema';
import { clampScroll, smooth } from '../src/world/cameraMath';

describe('FixedStepper', () => {
  it.each([30, 60, 90, 120])('em %i Hz roda 60 passos por segundo', (hz) => {
    const stepper = new FixedStepper();
    let steps = 0;
    for (let frame = 0; frame < hz * 10; frame++) stepper.advance(1000 / hz, () => steps++);
    expect(Math.abs(steps - 600)).toBeLessThanOrEqual(1);
  });

  it('depois de um travamento longo não dispara centenas de passos', () => {
    let steps = 0;
    new FixedStepper().advance(5000, () => steps++);
    expect(steps).toBeLessThanOrEqual(6);
  });
});

describe('StateMachine', () => {
  it('chama entrar e sair na ordem e zera o tempo do estado', () => {
    const log: string[] = [];
    const state = (name: 'a' | 'b', next: 'a' | 'b' | null): State<string[], 'a' | 'b'> => ({
      name,
      enter: (context) => context.push(`entra ${name}`),
      update: () => next,
      exit: (context) => context.push(`sai ${name}`),
    });
    const machine = new StateMachine(log, [state('a', 'b'), state('b', null)], 'a');
    machine.update(0.5);
    expect([machine.current, machine.elapsed]).toEqual(['b', 0]);
    machine.update(0.5);
    expect(machine.elapsed).toBe(0.5);
    expect(log).toEqual(['entra a', 'sai a', 'entra b']);
  });
});

describe('tela e câmera', () => {
  it('mantém 360 de altura e a largura entre 640 e 800', () => {
    expect(viewSize(915, 412)).toEqual({ width: 800, height: 360 });
    expect(viewSize(667, 375)).toEqual({ width: 640, height: 360 });
    expect(viewSize(1024, 768)).toEqual({ width: 640, height: 360 });
    expect(viewSize(1000, 360)).toEqual({ width: 800, height: 360 });
  });

  it('centraliza a sala menor que a tela e não passa das bordas da maior', () => {
    expect(clampScroll(50, 800, 640)).toBe(-80);
    expect(clampScroll(-50, 640, 1280)).toBe(0);
    expect(clampScroll(9999, 640, 1280)).toBe(640);
  });

  it('a suavização da câmera é igual em 60 e 120 Hz', () => {
    const run = (hz: number) => {
      let value = 0;
      for (let i = 0; i < hz / 2; i++) value = smooth(value, 100, 0.12, 1 / hz);
      return value;
    };
    expect(run(60)).toBeCloseTo(run(120), 6);
  });
});

describe('validação dos JSON', () => {
  const schema = obj({ dano: num(0) });
  it('aponta o campo errado, faltando ou desconhecido', () => {
    expect(schema({ dano: 8 }, 'garras')).toEqual({ dano: 8 });
    expect(() => schema({ dano: -1 }, 'garras')).toThrow('garras.dano');
    expect(() => schema({}, 'garras')).toThrow('garras.dano');
    expect(() => schema({ dano: 8, danno: 9 }, 'garras')).toThrow('garras.danno');
  });
});
