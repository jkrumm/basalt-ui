import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkAsyncPredicates } from './check-test-waits'

const root = mkdtempSync(join(tmpdir(), 'test-waits-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function helper(body: string): void {
  mkdirSync(join(root, 'packages/a/tests'), { recursive: true })
  writeFileSync(join(root, 'packages/a/tests/wait.ts'), body)
}

test('an async waitForFunction predicate is flagged', () => {
  helper(`export async function rested(page: Page) {
  await page.raw.waitForFunction(async (sel) => {
    await frame()
    return box(sel) === first
  }, SHEET)
}
`)
  expect(checkAsyncPredicates(root)).toMatchObject([{ file: 'packages/a/tests/wait.ts', line: 2 }])
})

test('a synchronous predicate and a poll inside evaluate pass', () => {
  helper(`export async function rested(page: Page) {
  await page.waitForFunction(() => document.title === 'x')
  await page.evaluate(async () => { await frame() })
}
`)
  expect(checkAsyncPredicates(root)).toEqual([])
})
