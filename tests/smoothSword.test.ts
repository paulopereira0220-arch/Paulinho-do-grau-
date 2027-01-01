import { expect, it } from 'vitest';
import { double } from '../src/ui/hero/smoothSword';

it('a espada cresce o dobro e só arredonda as diagonais', () => {
  const [o, x] = [0, 0xff2040ff];
  const grow = (pixels: number[], width: number) => {
    const source = new Uint8ClampedArray(new Uint32Array(pixels).buffer);
    const { data } = double({ data: source, width, height: pixels.length / width });
    return [...new Uint32Array(data.buffer)];
  };
  // Cor lisa continua lisa.
  expect(grow([x, x, x, x], 2)).toEqual(Array(16).fill(x));
  // Um degrau ganha um canto cortado.
  const step = grow([o, o, x, o, x, x, x, x, x], 3);
  expect(step).toHaveLength(36);
  // O meio era um quadrado cheio; agora a quina dele, do lado do vazio, fica vazia.
  expect(step.slice(12, 18)).toEqual([o, o, o, x, x, x]);
  expect(step.slice(18, 24)).toEqual([o, x, x, x, x, x]);
});
