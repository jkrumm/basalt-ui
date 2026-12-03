import { describe, expect, test } from 'bun:test'

import { selectPack } from './pack-select'
import type { Change } from './pack-select'

const declared = new Set(['react', 'clsx', '@base-ui/react', 'd3-scale'])
const P = 'packages/basalt-ui/'

const run = (...changes: Change[]) => selectPack({ changes, declared })
const modified = (path: string, ...added: string[]): Change => ({ status: 'M', path, added })
const runs = (path: string, line: string): boolean => run(modified(path, line)).run

describe('the pack test pick', () => {
  test('a component, a stylesheet, a document and a test run nothing', () => {
    const picked = run(
      modified(
        P + 'src/ui/button.tsx',
        "import { cn } from '../core/cn'",
        "import clsx from 'clsx'",
      ),
      modified(P + 'src/ui/button.css', '.a { color: red }'),
      modified(P + 'src/ui/button.test.tsx', "import 'left-pad'"),
      modified(P + 'README.md', 'words'),
      modified(P + 'tests/layout/x.layout.test.ts', "import 'whatever'"),
      modified('apps/playground/src/main.tsx', "import 'whatever'"),
      modified('docs/validation.md', 'words'),
    )
    expect(picked).toEqual({ run: false, reasons: [] })
  })

  test('the manifest, the build config, the lockfile and the pack scripts run it', () => {
    for (const path of [
      P + 'package.json',
      P + 'tsup.config.ts',
      P + 'tsconfig.build.json',
      P + 'scripts/pack-test.sh',
      P + 'scripts/copy-assets.mjs',
      P + 'scripts/check-dist-layering.mjs',
      'bun.lock',
      'package.json',
    ]) {
      expect(run(modified(path)).run, path).toBe(true)
    }
  })

  test('the CLI, the linter, the agent layer and the blocks the scratch installs run run it', () => {
    for (const path of [
      P + 'src/cli/init/index.ts',
      P + 'src/lint/rules/structure/control-home.ts',
      P + 'agent/skills/basalt-design/SKILL.md',
      P + 'blocks/list-page/block.json',
      P + 'configs/oxlint-app.json',
      P + 'migrations/areas/x.json',
      P + 'bin/basalt-ui.mjs',
    ]) {
      expect(run(modified(path)).run, path).toBe(true)
    }
  })

  test('a test of the CLI runs nothing', () => {
    expect(run(modified(P + 'src/cli/init/init.test.ts', 'x')).run).toBe(false)
  })

  test('a shipped file added or deleted runs it; a src file deleted or renamed too; one added does not', () => {
    expect(run({ status: 'A', path: P + 'docs/new.md', added: [] }).run).toBe(true)
    expect(run({ status: 'D', path: P + 'llms.txt', added: [] }).run).toBe(true)
    expect(run({ status: 'D', path: P + 'src/charts/index.ts', added: [] }).run).toBe(true)
    expect(run({ status: 'R', path: P + 'src/ui/b.tsx', added: [] }).run).toBe(true)
    expect(
      run({ status: 'A', path: P + 'src/ui/new.tsx', added: ["import { cn } from '../core/cn'"] })
        .run,
    ).toBe(false)
    expect(run(modified(P + 'docs/page.md', 'edited')).run).toBe(false)
  })

  test('an undeclared package runs it, a declared one, a builtin and the package itself do not', () => {
    const at = (line: string) => run(modified(P + 'src/ui/x.tsx', line))
    expect(at("import { a } from 'left-pad'")).toEqual({
      run: true,
      reasons: [P + 'src/ui/x.tsx imports left-pad, which package.json does not declare'],
    })
    expect(at("import { a } from '@scope/pkg/sub'").run).toBe(true)
    expect(at("const m = await import('left-pad')").run).toBe(true)
    expect(at("import { a } from '@base-ui/react/field'").run).toBe(false)
    expect(at("import { a } from 'react/jsx-runtime'").run).toBe(false)
    expect(at("import fs from 'node:fs'").run).toBe(false)
    expect(at("import path from 'path'").run).toBe(false)
    expect(at("import { x } from 'basalt-ui/charts'").run).toBe(false)
    expect(at("const from = 'left-pad'; Array.from('left-pad')").run).toBe(false)
  })

  test('a package one entry owns runs it from any file', () => {
    const picked = run(
      modified(P + 'src/form/x.tsx', "import { DayPicker } from 'react-day-picker'"),
    )
    expect(picked.reasons).toEqual([
      P + 'src/form/x.tsx imports react-day-picker, which one entry owns',
    ])
  })

  test('a css import of an undeclared package runs it', () => {
    expect(run(modified(P + 'src/css/x.css', "@import 'some-sheet/base.css';")).run).toBe(true)
    expect(run(modified(P + 'src/css/x.css', "@import './base.css';")).run).toBe(false)
  })

  test('the UI-free folders and the root barrel hold their imports in the folder', () => {
    expect(runs(P + 'src/charts/line.tsx', "import { a } from './area'")).toBe(false)
    expect(runs(P + 'src/charts/parts/line.tsx', "import { a } from '../area'")).toBe(false)
    expect(runs(P + 'src/charts/line.tsx', "import { Button } from '../ui/button'")).toBe(true)
    expect(runs(P + 'src/tokens/index.ts', "export * from '../core/x'")).toBe(true)
    expect(runs(P + 'src/ui/card.tsx', "import { a } from '../charts/line'")).toBe(false)
    expect(runs(P + 'src/index.ts', "export * from './charts'")).toBe(true)
    expect(runs(P + 'src/index.ts', "export * from './ui/button'")).toBe(false)
  })
})
