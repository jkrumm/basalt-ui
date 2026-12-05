import { describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { foldersToTrim, labelOf, labelsToRemove, newestNames, retainOutput } from './retain'

const day = (n: number) => Date.UTC(2026, 10, n)
const dated = (name: string, n: number) => ({ name, mtimeMs: day(n) })

describe('newestNames', () => {
  test('orders by change time, newest first, ties by name', () => {
    expect(newestNames([dated('b', 1), dated('a', 1), dated('c', 2)], 2)).toEqual(['c', 'a'])
  })
})

describe('labelsToRemove', () => {
  test('keeps keel, the newest labels and the pinned one', () => {
    const labels = [
      dated('keel', 1),
      dated('w1', 2),
      dated('w2', 3),
      dated('w3', 4),
      dated('w4', 5),
    ]
    expect(labelsToRemove(labels, 2, new Set(['w1']))).toEqual(['w2'])
  })

  test('never removes keel, however old', () => {
    expect(labelsToRemove([dated('keel', 1)], 1, new Set())).toEqual([])
  })
})

describe('foldersToTrim', () => {
  test('trims every folder but the newest keep', () => {
    expect(
      foldersToTrim([dated('e1', 1), dated('e2', 2), dated('e3', 3), dated('e4', 4)], 3),
    ).toEqual(['e1'])
  })
})

describe('labelOf', () => {
  test('reads the label out of a design-parity out dir', () => {
    expect(labelOf('.design-parity/w53/trial-v7')).toBe('w53')
    expect(labelOf('/tmp/elsewhere')).toBeNull()
  })
})

describe('retainOutput', () => {
  test('dry run reports, apply removes, and text and keel stay', async () => {
    const root = await mkdtemp(join(tmpdir(), 'retain-'))
    const files: Record<string, string> = {
      '.design-parity/keel/a.png': 'k',
      '.design-parity/w1/x.png': 'x',
      '.design-parity/w2/x.png': 'x',
      '.design-parity/w3/x.png': 'x',
      '.design-parity/w4/x.png': 'x',
      '.basalt/shots/last.json': JSON.stringify({ out: '.design-parity/w1/trial' }),
      '.evidence/v3-shots/e1/s.png': 's',
      '.evidence/v3-shots/e1/prompt.md': 'text',
      '.evidence/v3-shots/e1/dist/assets/app.js': 'build',
      '.evidence/v3-shots/e2/s.png': 's',
      '.evidence/v3-shots/e3/s.png': 's',
      '.evidence/v3-shots/e4/s.png': 's',
      '.evidence/v3-shots/notes/prompt.md': 'text',
      '.evidence/v3-shots/top.png': 't',
    }
    for (const [rel, body] of Object.entries(files)) {
      await mkdir(dirname(join(root, rel)), { recursive: true })
      await writeFile(join(root, rel), body)
    }
    // Directory mtimes are set after the writes, which would otherwise bump them.
    const stamps: Record<string, number> = {
      '.design-parity/keel': 1,
      '.design-parity/w1': 2,
      '.design-parity/w2': 3,
      '.design-parity/w3': 4,
      '.design-parity/w4': 5,
      '.evidence/v3-shots/e1': 1,
      '.evidence/v3-shots/e2': 2,
      '.evidence/v3-shots/e3': 3,
      '.evidence/v3-shots/e4': 4,
    }
    for (const [rel, n] of Object.entries(stamps)) {
      const t = day(n) / 1000
      await utimes(join(root, rel), t, t)
    }

    const exists = (rel: string) => Bun.file(join(root, rel)).exists()
    const dry = await retainOutput(root, { keep: 2, apply: false })
    expect(dry.labelsRemoved).toEqual(['w2'])
    expect(dry.filesRemoved).toBe(4)
    expect(await exists('.design-parity/w2/x.png')).toBe(true)
    expect(await exists('.evidence/v3-shots/e1/s.png')).toBe(true)

    const applied = await retainOutput(root, { keep: 2, apply: true })
    expect(applied.labelsRemoved).toEqual(['w2'])
    expect(await exists('.design-parity/w2/x.png')).toBe(false)
    expect(await exists('.design-parity/keel/a.png')).toBe(true)
    expect(await exists('.design-parity/w1/x.png')).toBe(true)
    expect(await exists('.evidence/v3-shots/e1/s.png')).toBe(false)
    expect(await exists('.evidence/v3-shots/e1/prompt.md')).toBe(true)
    expect(await exists('.evidence/v3-shots/e1/dist/assets/app.js')).toBe(false)
    expect(await exists('.evidence/v3-shots/e2/s.png')).toBe(false)
    expect(await exists('.evidence/v3-shots/e3/s.png')).toBe(true)
    expect(await exists('.evidence/v3-shots/notes/prompt.md')).toBe(true)
    expect(await exists('.evidence/v3-shots/top.png')).toBe(true)
  })

  test('an empty repo has nothing to remove', async () => {
    const root = await mkdtemp(join(tmpdir(), 'retain-empty-'))
    expect(await retainOutput(root, { apply: true })).toEqual({
      apply: true,
      labelsRemoved: [],
      filesRemoved: 0,
      bytesRemoved: 0,
    })
  })
})
