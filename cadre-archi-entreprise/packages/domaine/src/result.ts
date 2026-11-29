/** Résultat d'une opération métier : les erreurs métier sont retournées, jamais levées. */
export type Ok<T> = { readonly ok: true; readonly valeur: T }
export type Err<E> = { readonly ok: false; readonly erreur: E }
export type Result<T, E> = Ok<T> | Err<E>

export const ok = <T>(valeur: T): Ok<T> => ({ ok: true, valeur })
export const err = <E>(erreur: E): Err<E> => ({ ok: false, erreur })

export const estOk = <T, E>(r: Result<T, E>): r is Ok<T> => r.ok
export const estErr = <T, E>(r: Result<T, E>): r is Err<E> => !r.ok

export const mapResult = <T, U, E>(r: Result<T, E>, f: (v: T) => U): Result<U, E> =>
  r.ok ? ok(f(r.valeur)) : r
