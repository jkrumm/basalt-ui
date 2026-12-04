import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { RemotePad } from '../../src/ui/remote-pad'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const root = join(import.meta.dirname, '..', '..', '..', '..')
let scratch = ''
let html = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'remote-pad-'))
  const output = join(scratch, 'tailwind.css')
  const css = Bun.spawnSync(
    [
      join(root, 'node_modules/.bin/tailwindcss'),
      '--input',
      join(import.meta.dirname, 'fixture/tailwind.css'),
      '--output',
      output,
    ],
    { cwd: root, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) throw new Error(`remote-pad: tailwind failed:\n${css.stderr.toString()}`)
  const dpad = {
    up: { key: 'up', label: 'Up' },
    left: { key: 'left', label: 'Left' },
    select: { key: 'select', label: 'Select' },
    right: { key: 'right', label: 'Right' },
    down: { key: 'down', label: 'Down' },
  }
  const pad = renderToString(
    createElement(RemotePad, { dpad, size: 'key', onKey: () => {}, 'aria-label': 'Remote' }),
  )
  html = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${readFileSync(output, 'utf8')}</style></head><body>${pad}</body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

layout('RemotePad key layout', () => {
  for (const width of [390, 1800]) {
    test(`equal gaps in a ${width}px container`, async () => {
      const page = await openDocument(html, { name: `${width}px`, width, height: 844 })
      const gaps = await page.raw.evaluate(() => {
        const [up, left, select, right, down] = ['up', 'left', 'select', 'right', 'down'].map(
          (key) => document.querySelector(`[data-key="${key}"]`)!.getBoundingClientRect(),
        )
        return [
          select!.top - up!.bottom,
          select!.left - left!.right,
          right!.left - select!.right,
          down!.top - select!.bottom,
        ]
      })
      for (const gap of gaps) expect(gap).toBeCloseTo(8, 1)
    })
  }
})
