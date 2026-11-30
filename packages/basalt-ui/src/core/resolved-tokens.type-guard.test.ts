/**
 * Compile-time proof of the resolved-token surface: `roles` has every `TokenRole` key and no other,
 * the hook returns `ResolvedTokens | null`. Checked by `tsc --noEmit`; every `@ts-expect-error` is one "never".
 */
import { expect, test } from 'bun:test'
import { TOKEN_ROLES } from './resolved-tokens'
import type { ResolvedTokens, TokenRole } from './resolved-tokens'
import { useResolvedTokens } from './use-resolved-tokens'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assert = <T extends true>(): T | undefined => undefined

assert<Equal<keyof ResolvedTokens['roles'], TokenRole>>()
assert<Equal<(typeof TOKEN_ROLES)[number], TokenRole>>()
assert<Equal<ResolvedTokens['accent'], import('../tokens/accents').AccentName | undefined>>()

const hook: () => ResolvedTokens | null = useResolvedTokens
void hook

export function rejected(tokens: ResolvedTokens): void {
  // @ts-expect-error a role that is not in BASALT is no key of roles
  void tokens.roles.brandd
  // @ts-expect-error a bare string is no TokenRole
  const role: TokenRole = 'nope'
  void role
  // @ts-expect-error the paint takes a string or a { light, dark } pair
  tokens.resolve({ light: '#fff' })
}

test('the role list is the TokenRole union, and roles reads one key per role', () => {
  expect(TOKEN_ROLES).toContain('brand')
  expect(TOKEN_ROLES).toHaveLength(19)
})
