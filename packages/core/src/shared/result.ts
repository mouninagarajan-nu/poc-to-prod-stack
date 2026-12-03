// Expected failures are values, not exceptions. Callers must check `ok`.
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T = void>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });

export const isErrResult = (value: unknown): value is Err<unknown> =>
  typeof value === 'object' && value !== null && 'ok' in value && value.ok === false;
