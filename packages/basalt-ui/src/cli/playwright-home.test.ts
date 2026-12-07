import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

import { playwrightVersion } from './board-freshness'
import { launchLine, resolvePlaywright } from './shot/playwright'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pw-home-'))
  mkdirSync(join(root, '.git'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

function put(rel: string, content: string): void {
  const abs = join(root, rel)
  mkdirSync(dirname(abs), { recursive: true })
  writeFileSync(abs, content)
}

/** A package that declares `name` and holds it in its own node_modules, as an isolated linker does. */
function pkg(dir: string, name: string): void {
  put(join(dir, 'package.json'), JSON.stringify({ devDependencies: { [name]: '1.65.1' } }))
  put(
    join(dir, 'node_modules', name, 'package.json'),
    JSON.stringify({ name, version: '1.65.1', main: 'index.js' }),
  )
  put(
    join(dir, 'node_modules', name, 'index.js'),
    'module.exports = { chromium: { launchServer() {}, connect() {} } }',
  )
}

function workspace(): string {
  put('package.json', JSON.stringify({ workspaces: ['apps/*', 'e2e'] }))
  put('bun.lock', '')
  put('apps/site/package.json', '{}')
  return join(root, 'apps/site')
}

describe('Playwright in a workspace', () => {
  it('resolves @playwright/test declared by another package, from the app', () => {
    const app = workspace()
    pkg('e2e', '@playwright/test')
    expect(resolvePlaywright(app)).not.toBeNull()
    expect(playwrightVersion(app)).toBe('1.65.1')
    expect(launchLine(app)).toBe(
      'basalt-ui shot found Playwright in ../../e2e but no browser launched: cd ../../e2e && bunx playwright install chromium',
    )
  })

  it('resolves @playwright/test installed in the directory itself', () => {
    pkg('.', '@playwright/test')
    expect(resolvePlaywright(root)).not.toBeNull()
    expect(launchLine(root)).toBe(
      'basalt-ui shot found Playwright but no browser launched: npx playwright install chromium',
    )
  })

  it('names the playwright-core bin when only the core is installed', () => {
    pkg('.', 'playwright-core')
    expect(launchLine(root)).toContain('npx playwright-core install chromium')
  })

  it('is null when no package of the workspace declares it', () => {
    const app = workspace()
    put('e2e/package.json', '{}')
    expect(resolvePlaywright(app)).toBeNull()
    expect(playwrightVersion(app)).toBeNull()
  })

  it('does not look past the git root', () => {
    pkg('e2e', '@playwright/test')
    put('package.json', JSON.stringify({ workspaces: ['e2e'] }))
    put('inner/package.json', '{}')
    mkdirSync(join(root, 'inner/.git'))
    expect(resolvePlaywright(join(root, 'inner'))).toBeNull()
  })
})
