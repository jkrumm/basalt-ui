/**
 * `useMessages(...areas)`: the text of the given areas, with the app's overrides applied. Internal; apps
 * override through the provider's `messages` prop and never call this.
 *
 * Each area is its own defaults object (`useMessages(table, common)`), so the key and argument types come
 * from the defaults and a part imports only the areas it reads. A key that two areas define is a type
 * error by the coverage test, so the merge order never decides a text.
 */
import { useMemo } from 'react'
import { createFormat, useFormat } from '../format'
import type { Format } from '../format'
import { useIntl } from '../provider-props'
import type { BasaltMessages } from './index'

type ArgsOf<M> = M extends (f: Format, ...a: infer P) => string ? P : []
export type Intersect<T extends unknown[]> = T extends [infer H, ...infer R]
  ? H & Intersect<R>
  : unknown

export type Translate<A> = <K extends Extract<keyof A, string>>(
  key: K,
  ...args: ArgsOf<Exclude<A[K], undefined>>
) => string

/** The English text of the given areas, without a provider: a function that takes no overrides (tests, builders with no React context). */
export function plainMessages<const A extends Partial<BasaltMessages>[]>(
  ...areas: A
): Translate<Intersect<A>> {
  const defaults = Object.assign({}, ...areas) as Record<string, unknown>
  return ((key: string, ...args: unknown[]) => {
    const msg = defaults[key]
    return typeof msg === 'function'
      ? (msg as (f: Format, ...a: unknown[]) => string)(createFormat({ locale: 'en' }), ...args)
      : String(msg)
  }) as Translate<Intersect<A>>
}

/** One to three areas: the memo below keys on each, so a fourth would go stale unseen. */
type Areas =
  | [Partial<BasaltMessages>]
  | [Partial<BasaltMessages>, Partial<BasaltMessages>]
  | [Partial<BasaltMessages>, Partial<BasaltMessages>, Partial<BasaltMessages>]

export function useMessages<const A extends Areas>(...areas: A): Translate<Intersect<A>> {
  const format = useFormat()
  const overrides = useIntl().messages as Record<string, unknown> | undefined
  // The areas are module constants, so their identities are the memo's key: a part's `t` stays the
  // same function across renders and is safe in a dependency list.
  const [first, second, third] = areas
  return useMemo(() => {
    const defaults = Object.assign({}, first, second, third) as Record<string, unknown>
    return ((key: string, ...args: unknown[]) => {
      const msg = overrides?.[key] ?? defaults[key]
      return typeof msg === 'function'
        ? (msg as (f: Format, ...a: unknown[]) => string)(format, ...args)
        : String(msg)
    }) as Translate<Intersect<A>>
  }, [first, second, third, overrides, format])
}
