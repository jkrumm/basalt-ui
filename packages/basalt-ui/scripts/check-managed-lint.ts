#!/usr/bin/env bun
/**
 * Managed-file lint gate: the files `basalt-ui sync` writes into a consumer must pass basalt-config's oxlint base.
 * A consumer that lints its whole tree with `--deny-warnings` fails on a managed file the base rejects, and the
 * consumer cannot edit it (sync rewrites it).
 *
 * Each managed template is copied byte for byte (the hook is `agent/templates/hook.mjs.tpl` -> `.basalt/hook.mjs`)
 * and linted with basalt-config's `oxlint.json`. The type-aware option is off: this repo carries no
 * `oxlint-tsgolint`, and the consumer's own run covers the type-aware rules.
 *
 * Usage: bun packages/basalt-ui/scripts/check-managed-lint.ts
 * Exit 0 when every managed file is clean, 1 on a finding.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import base from 'basalt-config/oxlint.json'

const PKG = resolve(fileURLToPath(new URL('..', import.meta.url)))

// Template path (in agent/templates) of each file sync writes into a consumer.
const MANAGED = ['hook.mjs.tpl']

const { typeAware: _typeAware, ...options } = base.options ?? {}
const config = { ...base, options }

const dir = mkdtempSync(join(tmpdir(), 'managed-lint-'))
try {
  const configPath = join(dir, 'oxlint.json')
  writeFileSync(configPath, JSON.stringify(config, null, 2))
  const files = MANAGED.map((tpl) => {
    const out = join(dir, basename(tpl, '.tpl'))
    copyFileSync(join(PKG, 'agent/templates', tpl), out)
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
  if (run.status === 0) {
    console.log(`managed-lint: ${MANAGED.length} managed file(s) clean against basalt-config`)
    process.exit(0)
  }
  process.stderr.write(run.stdout + run.stderr)
  console.error(
    "managed-lint: a managed file fails basalt-config's oxlint base; fix its template under agent/templates",
  )
  process.exit(1)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
