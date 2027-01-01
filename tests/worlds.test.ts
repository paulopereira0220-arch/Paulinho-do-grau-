import { describe, expect, it } from 'vitest';
import { worldsConfig } from '../src/data';
import { rooms } from '../src/world/roomRegistry';
import { isWorldOpen, worldFlag } from '../src/world/worlds';

const open = (flags: string[]) => worldsConfig.filter((world) => isWorldOpen(world, flags)).map(({ name }) => name);

describe('mundos', () => {
  it('em um save novo, só o Banho Sangrento está aberto', () => {
    expect(worldsConfig.map(({ name }) => name)).toEqual([
      'Banho Sangrento',
      'Vale do Enxofre',
      'Vômito do Belzebu',
      'Inferno Absoluto',
    ]);
    expect(open([])).toEqual(['Banho Sangrento']);
  });

  it('matar o chefe de um mundo abre só o próximo', () => {
    const flags: string[] = [];
    worldsConfig.forEach(({ id }, index) => {
      expect(open(flags)).toHaveLength(index + 1);
      flags.push(worldFlag(id));
    });
  });

  it('o portal do demônio de chifres abre o Vale do Enxofre', () => {
    const portal = rooms.get('S6')!.props.find(({ kind }) => kind === 'portal')!;
    expect(portal.needs).toBe('demonio-derrotado');
    // Só matar não basta: é preciso entrar no portal.
    expect(open([portal.needs!])).toEqual(['Banho Sangrento']);
    expect(open([portal.flag!])).toEqual(['Banho Sangrento', 'Vale do Enxofre']);
  });
});
