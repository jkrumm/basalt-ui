import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

import { selectTauri } from './tauri-select'

describe('selectTauri', () => {
  test.each([
    'packages/basalt-ui/agent/templates/tauri/Cargo.toml.tpl',
    'packages/basalt-ui/src/cli/init/tauri.ts',
    'packages/basalt-ui/src/shell/menu-template.ts',
    'packages/basalt-ui/src/shell/chrome.tsx',
    'packages/basalt-ui/src/testing/index.ts',
    'packages/basalt-ui/scripts/tauri-scaffold-check.sh',
  ])('%s runs the check', (file) => {
    expect(selectTauri(['README.md', file])).toEqual({ run: true, reason: `${file} changed` })
  })

  test.each([
    'packages/basalt-ui/src/testing/states.test.ts',
    'packages/basalt-ui/src/cli/init/tauri.test.ts',
    'packages/basalt-ui/agent/templates/site-layout.astro.tpl',
    'packages/basalt-ui/agent/templates/AGENTS-block.site.md.tpl',
  ])('%s skips the check', (file) => {
    expect(selectTauri(['README.md', file])).toEqual({
      run: false,
      reason: 'nothing the scaffold check reads changed',
    })
  })

  test('a test file beside a template that is written runs it', () => {
    expect(
      selectTauri([
        'packages/basalt-ui/src/testing/states.test.ts',
        'packages/basalt-ui/agent/templates/tauri/Cargo.toml.tpl',
      ]),
    ).toEqual({
      run: true,
      reason: 'packages/basalt-ui/agent/templates/tauri/Cargo.toml.tpl changed',
    })
  })

  test('a chart file skips it', () => {
    expect(selectTauri(['packages/basalt-ui/src/charts/lines.tsx']).run).toBe(false)
  })

  test('a base without a merge base runs it', () => {
    const out = spawnSync(
      process.execPath,
      [join(import.meta.dir, 'tauri-select.ts'), '--base', 'no-such-ref'],
      { encoding: 'utf8' },
    )
    expect(out.status).toBe(0)
    expect(out.stdout).toStartWith('run: ')
  })
})
