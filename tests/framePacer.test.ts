import { describe, expect, it, vi } from 'vitest';
import { FramePacer } from '../src/core/FramePacer';
import { setPixelDensity, snap } from '../src/core/pixelSnap';
import { castOf } from '../src/world/cast';
import { rooms } from '../src/world/roomRegistry';

/** Passa `seconds` de tela com os intervalos dados, em círculo, e conta os quadros desenhados. */
function play(pacer: FramePacer, intervals: readonly number[], seconds: number): number[] {
  const drawn: number[] = [];
  for (let time = 0, i = 0; time < seconds * 1000; i++) {
    const delta = intervals[i % intervals.length]!;
    time += delta;
    const elapsed = pacer.tick(delta);
    if (elapsed === null) continue;
    drawn.push(elapsed);
    pacer.watch(elapsed);
  }
  return drawn;
}

describe('FramePacer', () => {
  it('não mexe em nada quando o jogo está liso', () => {
    for (const interval of [1000 / 60, 1000 / 90, 1000 / 120]) {
      const onSlow = vi.fn();
      const drawn = play(new FramePacer(onSlow), [interval], 20);
      expect(onSlow).not.toHaveBeenCalled();
      expect(Math.max(...drawn)).toBeCloseTo(interval);
    }
  });

  it('percebe travadinhas mesmo com a média alta', () => {
    const onSlow = vi.fn();
    // Um quadro perdido a cada seis: ainda são mais de 50 por segundo.
    play(new FramePacer(onSlow), [16.7, 16.7, 16.7, 16.7, 16.7, 33.3], 5);
    expect(onSlow).toHaveBeenCalled();
  });

  it('em tela rápida, primeiro desenha a metade dos quadros, com ritmo igual', () => {
    const onSlow = vi.fn();
    const pacer = new FramePacer(onSlow);
    play(pacer, [8.3, 8.3, 8.3, 16.7], 4);
    expect(onSlow).not.toHaveBeenCalled();
    const calm = play(pacer, [8.3], 4);
    expect(calm.every((each) => Math.abs(each - 16.6) < 0.1)).toBe(true);
    expect(onSlow).not.toHaveBeenCalled();
  });

  it('um tranco só, ou a volta ao aplicativo, não conta', () => {
    const onSlow = vi.fn();
    const pacer = new FramePacer(onSlow);
    play(pacer, [16.7], 3);
    play(pacer, [3000], 3);
    play(pacer, [...Array<number>(70).fill(16.7), 50], 10);
    expect(onSlow).not.toHaveBeenCalled();
  });
});

describe('snap', () => {
  it('encaixa no pixel da tela, e não no do jogo', () => {
    setPixelDensity(2);
    expect(snap(10.3)).toBe(10.5);
    setPixelDensity(1);
    expect(snap(10.3)).toBe(10);
  });
});

describe('castOf', () => {
  it('junta os ambientes e os monstros de todas as salas do mundo', () => {
    const { themes, kinds } = castOf(rooms.get('B1')!, rooms.values());
    expect([...themes].sort()).toEqual(['belfry', 'fountain', 'terrace']);
    expect([...kinds].sort()).toEqual(['bat', 'beelzebub', 'minotaur', 'werewolf']);
  });

  it('inclui quem só aparece nas hordas', () => {
    for (const room of rooms.values()) {
      const { themes, kinds } = castOf(room, rooms.values());
      expect(themes.has(room.theme)).toBe(true);
      for (const { kind } of room.hordes.flatMap(({ waves }) => waves.flat())) expect(kinds.has(kind)).toBe(true);
    }
  });
});
