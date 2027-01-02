import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { heroesConfig, merchantConfig, titleConfig } from '../src/data';

/** Lê o tamanho de um WebP sem perdas direto do cabeçalho. */
function sizeOf(path: string): [number, number] {
  const file = readFileSync(path);
  expect(file.toString('latin1', 12, 16), 'o desenho do dono não pode perder qualidade').toBe('VP8L');
  const bits = file.readUInt32LE(21);
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
}

describe('tela de início', () => {
  it('a folha do demônio tem todos os quadros do GIF', () => {
    const { width, height, columns, frames } = titleConfig;
    expect(sizeOf('src/ui/title/images/demon.webp')).toEqual([width * columns, height * Math.ceil(frames / columns)]);
  });
});

describe('escolha de herói', () => {
  it('o Paulinho é o primeiro e cada vaga tem um espaço na grade', () => {
    expect(heroesConfig.list[0]?.name).toBe('Paulinho do Grau');
    expect((heroesConfig.list.length + heroesConfig.soon) % 3).toBe(0);
  });
});

describe('Seu Nonato', () => {
  it('tem o que falar em toda hora, em frases que cabem no balão', () => {
    for (const [mood, lines] of Object.entries(merchantConfig)) {
      if (typeof lines === 'string') continue;
      expect(lines.length, mood).toBeGreaterThan(1);
      for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(45);
    }
  });
});
