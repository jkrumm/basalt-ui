#!/usr/bin/env bun
/**
 * Managed-file lint gate: the files `basalt-ui sync` writes into a consumer must pass basalt-config's oxlint base.
 * A consumer that lints its whole tree with `--deny-warnings` fails on a managed file the base rejects, and the
 * consumer cannot edit it (sync rewrites it).
 *
 * The files are the ones sync renders: the shim from HOOK_TEMPLATE, and each harness plugin from HOOK_ADAPTERS
 * through renderAdapter. Each is copied to a temp dir and linted with basalt-config's `oxlint.json`. The type-aware
 * option is off: this repo carries no `oxlint-tsgolint`, and the consumer's own run covers the type-aware rules.
 *
 * Usage: bun packages/basalt-ui/scripts/check-managed-lint.ts
 * Exit 0 when every managed file is clean, 1 on a finding, 2 when oxlint or a managed template cannot be read.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import base from 'basalt-config/oxlint.json'
import { HOOK_ADAPTERS } from '../src/cli/harness'
import { HOOK_TEMPLATE, renderAdapter } from '../src/cli/sync/render'

const PKG = resolve(fileURLToPath(new URL('..', import.meta.url)))

function managedFiles(): { name: string; content: string | null }[] {
  return [
    { name: 'hook.mjs', content: readFileSync(resolve(PKG, HOOK_TEMPLATE), 'utf8') },
    ...HOOK_ADAPTERS.map((adapter) => ({
      name: basename(adapter.path),
      content: renderAdapter(PKG, adapter),
    })),
  ]
}

function lint(files: { name: string; content: string }[]): number {
  const dir = mkdtempSync(join(tmpdir(), 'managed-lint-'))
  try {
    const { typeAware: _typeAware, ...options } = base.options ?? {}
    const configPath = join(dir, 'oxlint.json')
    writeFileSync(configPath, JSON.stringify({ ...base, options }, null, 2))
    const paths = files.map(({ name, content }) => {
      const out = join(dir, name)
      writeFileSync(out, content)
      return out
    })
    const preflight = spawnSync('bunx', ['--no-install', 'oxlint', '--version'], {
      cwd: PKG,
      encoding: 'utf8',
    })
    if (preflight.status !== 0) {
      console.error('managed-lint: oxlint is not installed for basalt-ui; run bun install')
      return 2
    }
    const run = spawnSync(
      'bunx',
      ['--no-install', 'oxlint', '--deny-warnings', '-c', configPath, ...paths],
      {
        cwd: PKG,
        encoding: 'utf8',
      },
    )
    if (run.error || run.status === null) {
      console.error(`managed-lint: oxlint did not run (${run.error?.message ?? 'killed'})`)
      return 2
    }
    if (run.status === 0) return 0
    process.stderr.write(run.stdout + run.stderr)
    console.error(
      "managed-lint: a managed file fails basalt-config's oxlint base; fix its template under agent/templates",
    )
    return 1
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const files = managedFiles()
const missing = files.filter((file) => file.content === null)
if (missing.length > 0) {
  console.error(`managed-lint: no template for ${missing.map((file) => file.name).join(', ')}`)
  process.exitCode = 2
} else {
  const status = lint(files as { name: string; content: string }[])
  if (status === 0)
    console.log(`managed-lint: ${files.length} managed file(s) clean against basalt-config`)
  process.exitCode = status
}
