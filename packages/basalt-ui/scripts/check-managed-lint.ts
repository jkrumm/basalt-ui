#!/usr/bin/env bun
/**
 * Managed-file lint gate: the files `basalt-ui sync` writes into a consumer must pass basalt-config's oxlint base.
 * A consumer that lints its whole tree with `--deny-warnings` fails on a managed file the base rejects, and the
 * consumer cannot edit it (sync rewrites it).
 *
 * Each managed file is built the way sync builds it (`render.ts` renderAdapter: the shared runner, then the
 * harness's own half), copied to a temp dir and linted with basalt-config's `oxlint.json`. The type-aware option
 * is off: this repo carries no `oxlint-tsgolint`, and the consumer's own run covers the type-aware rules.
 *
 * Usage: bun packages/basalt-ui/scripts/check-managed-lint.ts
 * Exit 0 when every managed file is clean, 1 on a finding, 2 when oxlint cannot run.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import base from 'basalt-config/oxlint.json'

const PKG = resolve(fileURLToPath(new URL('..', import.meta.url)))
const TEMPLATES = resolve(PKG, 'agent/templates')

// Each managed file: its name in a consumer, and the templates it is concatenated from, in order.
const MANAGED: readonly { name: string; parts: readonly string[] }[] = [
  { name: 'hook.mjs', parts: ['hook.mjs.tpl'] },
  { name: 'basalt-hook-opencode.js', parts: ['hook-run.js.tpl', 'hook-opencode.js.tpl'] },
  { name: 'basalt-hook-pi.js', parts: ['hook-run.js.tpl', 'hook-pi.js.tpl'] },
]

const { typeAware: _typeAware, ...options } = base.options ?? {}
const config = { ...base, options }

const dir = mkdtempSync(join(tmpdir(), 'managed-lint-'))
let status = 0
try {
  const configPath = join(dir, 'oxlint.json')
  writeFileSync(configPath, JSON.stringify(config, null, 2))
  const files = MANAGED.map(({ name, parts }) => {
    const out = join(dir, name)
    writeFileSync(out, parts.map((part) => readFileSync(join(TEMPLATES, part), 'utf8')).join(''))
    return out
  })
  const run = spawnSync(
    'bunx',
    ['--no-install', 'oxlint', '--deny-warnings', '-c', configPath, ...files],
    {
      cwd: PKG,
      encoding: 'utf8',
    },
  )
  if (run.error || run.status === null) {
    console.error(
      `managed-lint: oxlint did not run (${run.error?.message ?? 'killed'}); run bun install`,
    )
    status = 2
  } else if (run.status === 0) {
    console.log(`managed-lint: ${MANAGED.length} managed file(s) clean against basalt-config`)
  } else {
    process.stderr.write(run.stdout + run.stderr)
    console.error(
      "managed-lint: a managed file fails basalt-config's oxlint base; fix its template under agent/templates",
    )
    status = 1
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
process.exitCode = status
