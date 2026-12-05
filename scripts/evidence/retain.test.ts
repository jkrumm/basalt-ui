import { describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { foldersToTrim, labelsToRemove, newestNames, retainOutput } from './retain'

const day = (n: number) => Date.UTC(2026, 10, n)
const dated = (name: string, n: number) => ({ name, mtimeMs: day(n) })

describe('newestNames', () => {
  test('orders by write time, newest first, ties by name', () => {
    expect(newestNames([dated('b', 1), dated('a', 1), dated('c', 2)], 2)).toEqual(['c', 'a'])
  })
})

describe('labelsToRemove', () => {
  test('keeps keel and the newest labels, removes the rest', () => {
    const labels = [
      dated('keel', 1),
      dated('w1', 2),
      dated('w2', 3),
      dated('w3', 4),
      dated('w4', 5),
    ]
    expect(labelsToRemove(labels, 2)).toEqual(['w1', 'w2'])
  })

  test('never removes keel, however old', () => {
    expect(labelsToRemove([dated('keel', 1)], 1)).toEqual([])
  })
})

describe('foldersToTrim', () => {
  test('trims every folder but the newest keep', () => {
    expect(
      foldersToTrim([dated('e1', 1), dated('e2', 2), dated('e3', 3), dated('e4', 4)], 3),
    ).toEqual(['e1'])
  })
})

describe('retainOutput', () => {
  test('dry run reports, apply removes, and text and keel stay', async () => {
    const root = await mkdtemp(join(tmpdir(), 'retain-'))
    // Each file's mtime is its folder's day, so a folder's recency is its newest file.
    const files: [string, number][] = [
      ['.design-parity/keel/a.png', 1],
      ['.design-parity/w1/x.png', 2],
      ['.design-parity/w2/x.png', 3],
      ['.design-parity/w3/x.png', 4],
      ['.design-parity/w4/x.png', 5],
      ['.evidence/v3-shots/e1/s.png', 1],
      ['.evidence/v3-shots/e1/prompt.md', 1],
      ['.evidence/v3-shots/e1/dist/assets/app.js', 1],
      ['.evidence/v3-shots/e2/s.png', 2],
      ['.evidence/v3-shots/e3/s.png', 3],
      ['.evidence/v3-shots/e4/s.png', 4],
      ['.evidence/v3-shots/notes/prompt.md', 9],
      ['.evidence/v3-shots/top.png', 9],
    ]
    for (const [rel, n] of files) {
      await mkdir(dirname(join(root, rel)), { recursive: true })
      await writeFile(join(root, rel), 'x')
      await utimes(join(root, rel), day(n) / 1000, day(n) / 1000)
    }

    const exists = (rel: string) => Bun.file(join(root, rel)).exists()
    const dry = await retainOutput(root, { keep: 2, apply: false })
    expect(dry.labelsRemoved).toEqual(['w1', 'w2'])
    expect(dry.filesRemoved).toBe(2 + 3)
    expect(await exists('.design-parity/w1/x.png')).toBe(true)
    expect(await exists('.evidence/v3-shots/e1/s.png')).toBe(true)

    const applied = await retainOutput(root, { keep: 2, apply: true })
    expect(applied.labelsRemoved).toEqual(['w1', 'w2'])
    expect(await exists('.design-parity/w1/x.png')).toBe(false)
    expect(await exists('.design-parity/w2/x.png')).toBe(false)
    expect(await exists('.design-parity/keel/a.png')).toBe(true)
    expect(await exists('.design-parity/w3/x.png')).toBe(true)
    expect(await exists('.evidence/v3-shots/e1/s.png')).toBe(false)
    expect(await exists('.evidence/v3-shots/e1/dist/assets/app.js')).toBe(false)
    expect(await exists('.evidence/v3-shots/e1/prompt.md')).toBe(true)
    expect(await exists('.evidence/v3-shots/e2/s.png')).toBe(false)
    expect(await exists('.evidence/v3-shots/e3/s.png')).toBe(true)
    expect(await exists('.evidence/v3-shots/notes/prompt.md')).toBe(true)
    expect(await exists('.evidence/v3-shots/top.png')).toBe(true)
  })

  test('a folder rewritten in place counts as newest, however old its directory', async () => {
    const root = await mkdtemp(join(tmpdir(), 'retain-inplace-'))
    const files: [string, number][] = [
      ['.design-parity/w1/x.png', 1],
      ['.design-parity/w2/x.png', 2],
      ['.design-parity/w3/x.png', 3],
      ['.design-parity/w4/x.png', 4],
    ]
    for (const [rel, n] of files) {
      await mkdir(dirname(join(root, rel)), { recursive: true })
      await writeFile(join(root, rel), 'x')
      await utimes(join(root, rel), day(n) / 1000, day(n) / 1000)
    }
    // w1 is the oldest directory, but its file was rewritten just now: it is kept with w4.
    await utimes(join(root, '.design-parity/w1/x.png'), Date.now() / 1000, Date.now() / 1000)
    const report = await retainOutput(root, { keep: 2, apply: false })
    expect(report.labelsRemoved).toEqual(['w2', 'w3'])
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
