// Validador pequeno para os arquivos JSON. Um número errado aparece como erro claro,
// com o caminho do campo, em vez de virar um comportamento estranho no jogo.

export type Parser<T> = (value: unknown, path: string) => T;
export type Parsed<P> = P extends Parser<infer T> ? T : never;

export class DataError extends Error {}

function fail(path: string, expected: string, value: unknown): never {
  throw new DataError(`Dado inválido em "${path}": esperava ${expected}, veio ${JSON.stringify(value)}`);
}

export const num =
  (min = -Infinity, max = Infinity): Parser<number> =>
  (value, path) =>
    typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
      ? value
      : fail(path, `número entre ${min} e ${max}`, value);

export const bool = (): Parser<boolean> => (value, path) =>
  typeof value === 'boolean' ? value : fail(path, 'um sim ou não (true/false)', value);

export const str = (): Parser<string> => (value, path) =>
  typeof value === 'string' && value.length > 0 ? value : fail(path, 'texto', value);

export const oneOf =
  <const T extends string>(options: readonly T[]): Parser<T> =>
  (value, path) =>
    options.find((option) => option === value) ?? fail(path, options.join(' | '), value);

export const nullable =
  <T>(parser: Parser<T>): Parser<T | null> =>
  (value, path) =>
    value === null ? null : parser(value, path);

export const list =
  <T>(item: Parser<T>): Parser<T[]> =>
  (value, path) =>
    Array.isArray(value) ? value.map((entry, index) => item(entry, `${path}[${index}]`)) : fail(path, 'lista', value);

export const obj =
  <S extends Record<string, Parser<unknown>>>(shape: S): Parser<{ [K in keyof S]: Parsed<S[K]> }> =>
  (value, path) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(path, 'objeto', value);
    const source = value as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (!(key in shape)) fail(`${path}.${key}`, 'um campo conhecido', source[key]);
    }
    const result: Record<string, unknown> = {};
    for (const [key, parser] of Object.entries(shape)) result[key] = parser(source[key], `${path}.${key}`);
    return result as { [K in keyof S]: Parsed<S[K]> };
  };
