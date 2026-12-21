/**
 * The build gate's test files (`make test-build`, its own CI step): the tests of the build scripts that parse the whole
 * package with ts-morph or the TypeScript checker. The unit suite (`make test`) does not run them, so no unit process
 * carries such a program. Each runs in a process of its own; the value is that process's peak in MiB on the step host
 * (measured 2026-12-01, gen-llms the larger figure the mini measures), which a parallel run budgets with
 * (scripts/unit-parallelism.ts). A rename fails loudly rather than going unnoticed.
 */
export const BUILD_GATE_MIB: Record<string, number> = {
  'packages/basalt-ui/scripts/check-agent-doc-drift.test.ts': 1500,
  'packages/basalt-ui/scripts/check-rule-tags.test.ts': 1400,
  'packages/basalt-ui/scripts/gen-docs.test.ts': 1150,
  'packages/basalt-ui/scripts/gen-llms-assert.test.ts': 1150,
  'packages/basalt-ui/scripts/gen-llms.test.ts': 1750,
  'packages/basalt-ui/scripts/gen-ui.test.ts': 1250,
  'packages/basalt-ui/scripts/migrating-imports.test.ts': 1400,
  'packages/basalt-ui/src/cli/sync/site-set.test.ts': 850,
  'packages/basalt-ui/tests/agent/live-5.test.ts': 900,
  'packages/basalt-ui/tests/agent/sk-7.test.ts': 900,
  'tests/agent-doc-drift.test.ts': 1200,
}
