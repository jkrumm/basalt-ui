import { useSyncExternalStore } from 'react'
import { resolvedTokensSnapshot, subscribeResolvedTokens } from './resolved-tokens'
import type { ResolvedTokens } from './resolved-tokens'

/**
 * The page's resolved token colors (`BASALT` roles, chart series, `resolve()`), for the scheme and
 * accent on `<html>` now. Re-renders on a change; `null` on the server and before hydration.
 *
 * @useWhen a canvas, WebGL or map renderer paints a color the page's tokens own
 * @neverWhen CSS or an SVG mark can take the `var()` itself: use `BASALT.*` there
 * @instead CartesianChart
 *
 * @example
 * const tokens = useResolvedTokens()
 * if (tokens) ctx.fillStyle = tokens.roles.brand
 */
export function useResolvedTokens(): ResolvedTokens | null {
  return useSyncExternalStore(subscribeResolvedTokens, resolvedTokensSnapshot, () => null)
}
