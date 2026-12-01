/**
 * `useText(...areas)`: the plain string keys of the given areas, with the app's overrides applied, for a
 * part that prints only words. It imports the provider's context and no formatter, so a primitive that
 * must stay small (`ui/card`, `ui/kbd`) takes its words here; a message that formats a number or a name
 * takes `useMessages`. Internal, like `useMessages`.
 */
import { useIntl } from '../provider-props'
import type { Intersect } from './use-messages'
import type { BasaltMessages } from './index'

type StringKeys<A> = { [K in keyof A]-?: A[K] extends string ? K : never }[keyof A] & string

export function useText<const A extends Partial<BasaltMessages>[]>(
  ...areas: A
): (key: StringKeys<Intersect<A>>) => string {
  const overrides = useIntl().messages as Record<string, unknown> | undefined
  const defaults = Object.assign({}, ...areas) as Record<string, unknown>
  return (key) => String(overrides?.[key] ?? defaults[key])
}
