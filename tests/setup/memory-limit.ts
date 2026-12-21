/**
 * The ceiling of one `bun test` process (tests/setup/memory-ceiling.ts). The largest process the suite starts on its
 * own peaks under 2 GiB (scripts/build-gate.ts, `BUILD_GATE_MIB`), so 4 GiB is only ever a runaway. A bare `bun test` over
 * every file in one heap is past it too: `make test` splits the suite.
 */
export const DEFAULT_CEILING_MIB = 4096

/** The ceiling in MiB: `BASALT_TEST_MEM_CEILING_MIB`, where 0 switches it off and anything else not a number is unset. */
export function ceilingMib(env: Readonly<Record<string, string | undefined>>): number | null {
  const raw = env.BASALT_TEST_MEM_CEILING_MIB?.trim()
  const value = raw ? Number(raw) : Number.NaN
  if (value === 0) return null
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_CEILING_MIB
}
