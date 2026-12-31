/**
 * The changes no selection of Astro parts can bound. scripts/matrix-select.ts measures every part for one, and
 * scripts/ci-proven.ts judges a push that holds one itself, even behind master's tip. No imports: job `proven` checks out
 * a few files alone.
 */

/** A test or test-only module: no page imports one, deleted or not. */
export const TEST = /\.(?:test|spec|cases|type-guard|type-test)\.[cm]?[jt]sx?$/

/** The package's sheets load on every page and a dependency's code ships inside the parts. */
export const movesEveryAstroPart = (file: string): boolean =>
  file === 'bun.lock' || (file.startsWith('packages/basalt-ui/src/') && !TEST.test(file))
