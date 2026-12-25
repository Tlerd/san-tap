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

// Sửa bốn phần dưới.
export const int: Schema<number> = (input) => input as number;

export function oneOf<const V extends string>(...values: V[]): Schema<V> {
  return (input) => input as V;
}

export function array<T>(item: Schema<T>): Schema<T[]> {
  return (input) => input as T[];
}

export function object<S extends Record<string, Schema<unknown>>>(shape: S): Schema<{ [K in keyof S]: Infer<S[K]> }> {
  return (input) => input as { [K in keyof S]: Infer<S[K]> };
}
