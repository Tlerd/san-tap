export class ParseError extends Error {
  path: string;
  constructor(path: string) {
    super(`dữ liệu sai ở "${path}"`);
    this.path = path;
  }
}

export type Schema<T> = (input: unknown) => T;
export type Infer<S> = S extends Schema<infer T> ? T : never;

export const str: Schema<string> = (input) => {
  if (typeof input !== 'string') throw new ParseError('');
  return input;
};

export const int: Schema<number> = (input) => {
  if (typeof input !== 'number' || !Number.isInteger(input)) throw new ParseError('');
  return input;
};

export function oneOf<const V extends string>(...values: V[]): Schema<V> {
  return (input) => {
    if (!values.includes(input as V)) throw new ParseError('');
    return input as V;
  };
}

function at<T>(key: string, schema: Schema<T>, value: unknown): T {
  try {
    return schema(value);
  } catch (e) {
    if (!(e instanceof ParseError)) throw e;
    throw new ParseError(e.path ? `${key}.${e.path}` : key);
  }
}

export function array<T>(item: Schema<T>): Schema<T[]> {
  return (input) => {
    if (!Array.isArray(input)) throw new ParseError('');
    return input.map((value, i) => at(String(i), item, value));
  };
}

export function object<S extends Record<string, Schema<unknown>>>(shape: S): Schema<{ [K in keyof S]: Infer<S[K]> }> {
  return (input) => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) throw new ParseError('');
    const source = input as Record<string, unknown>;
    return Object.fromEntries(Object.entries(shape).map(([k, s]) => [k, at(k, s, source[k])])) as { [K in keyof S]: Infer<S[K]> };
  };
}
