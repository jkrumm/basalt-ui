#!/usr/bin/env bun
/**
 * Managed-file lint gate: the files `basalt-ui sync` writes into a consumer must pass basalt-config's oxlint base.
 * A consumer that lints its whole tree with `--deny-warnings` fails on a managed file the base rejects, and the
 * consumer cannot edit it (sync rewrites it).
 *
 * The files are the ones sync renders: the shim from HOOK_TEMPLATE, and each harness plugin from HOOK_ADAPTERS
 * through renderAdapter. Each is written to a temp dir at its managed path, so no two collide, and linted with
 * basalt-config's `oxlint.json`. The type-aware option is off: this repo carries no `oxlint-tsgolint`, and the
 * consumer's own run covers the type-aware rules.
 *
 * Usage: bun packages/basalt-ui/scripts/check-managed-lint.ts
 * Exit 0 when every managed file is clean; 1 when oxlint reports a finding or rejects the config; 2 when a managed
 * template cannot be built or oxlint does not start.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HOOK_ADAPTERS } from '../src/cli/harness'
import { SHIM } from '../src/cli/lint/settings'
import { HOOK_TEMPLATE, renderAdapter } from '../src/cli/sync/render'

const PKG = resolve(fileURLToPath(new URL('..', import.meta.url)))

type ManagedFile = { path: string; content: string }

function managedFiles(): ManagedFile[] {
  const files: ManagedFile[] = [
    { path: SHIM, content: readFileSync(resolve(PKG, HOOK_TEMPLATE), 'utf8') },
  ]
  for (const adapter of HOOK_ADAPTERS) {
    const content = renderAdapter(PKG, adapter)
    if (content === null) throw new Error(`no template for ${adapter.path}`)
    files.push({ path: adapter.path, content })
  }
  return files
}

function lint(
  base: Record<string, unknown> & { options?: Record<string, unknown> },
  files: ManagedFile[],
): number {
  const dir = mkdtempSync(join(tmpdir(), 'managed-lint-'))
  try {
    const { typeAware: _typeAware, ...options } = base.options ?? {}
    const configPath = join(dir, 'oxlint.json')
    writeFileSync(configPath, JSON.stringify({ ...base, options }, null, 2))
    const paths = files.map(({ path, content }) => {
      const out = join(dir, path)
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, content)
      return out
    })
    const preflight = spawnSync('bunx', ['--no-install', 'oxlint', '--version'], {
      cwd: PKG,
      encoding: 'utf8',
    })
    if (preflight.status !== 0) {
      console.error(
        `managed-lint: oxlint is not installed for basalt-ui (${preflight.error?.message ?? 'exit ' + preflight.status}); run bun install`,
      )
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
      "managed-lint: oxlint reports a finding, or rejects basalt-config's base or the generated config; a finding means fixing its template under agent/templates",
    )
    return 1
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function main(): Promise<number> {
  try {
    const { default: base } = await import('basalt-config/oxlint.json')
    const files = managedFiles()
    const status = lint(base, files)
    if (status === 0)
      console.log(`managed-lint: ${files.length} managed file(s) clean against basalt-config`)
    return status
  } catch (error) {
    console.error(
      `managed-lint: cannot build the managed files: ${error instanceof Error ? error.message : String(error)}`,
    )
    return 2
  }
}

process.exitCode = await main()
