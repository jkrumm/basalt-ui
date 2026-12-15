import { describe, expect, test } from 'bun:test'
import { onDrawingPage } from './wedge'
import type { WatchedPage } from './wedge'

const WATCH = { frameMs: 20, everyMs: 5 }

type FakePage = WatchedPage & { wedged: boolean; closed: boolean }

/** A page whose frame probe never answers while `wedged`. */
const fakePage = (wedged: boolean): FakePage => {
  const page: FakePage = {
    wedged,
    closed: false,
    evaluate: () => (page.wedged ? new Promise(() => {}) : Promise.resolve()),
    context: () => ({
      close: async () => {
        page.closed = true
      },
    }),
  }
  return page
}

const slow = async (): Promise<string[]> => {
  await Bun.sleep(60)
  return []
}

const hangsOnWedged = (page: FakePage): Promise<string[]> =>
  page.wedged ? new Promise(() => {}) : Promise.resolve([])

const failsStep = async (): Promise<string[]> => ['overflow: timeout']

const throwsStep = async (): Promise<string[]> => {
  throw new Error('waitForSelector: timeout')
}

/** Opens the given pages in turn and records what was opened. */
const pages = (...wedged: boolean[]) => {
  const opened: FakePage[] = []
  const open = async (): Promise<FakePage> => {
    const page = fakePage(wedged[opened.length] ?? false)
    opened.push(page)
    return page
  }
  return { open, opened }
}

describe('onDrawingPage', () => {
  test('a drawing page answers once, failures and all', async () => {
    const { open, opened } = pages(false)
    expect(await onDrawingPage(open, async () => ['fit: cut'], WATCH)).toEqual(['fit: cut'])
    expect(opened.map((page) => page.closed)).toEqual([true])
  })

  test('a drawing page whose cell takes many looks is left alone', async () => {
    const { open, opened } = pages(false)
    expect(await onDrawingPage(open, slow, WATCH)).toEqual([])
    expect(opened).toHaveLength(1)
  })

  test('a cell that hangs on a wedged page runs again on a fresh one', async () => {
    const { open, opened } = pages(true)
    expect(await onDrawingPage(open, hangsOnWedged, WATCH)).toEqual([])
    expect(opened.map((page) => page.closed)).toEqual([true, true])
  })

  test('a cell that fails or throws on a wedged page runs again', async () => {
    for (const first of [failsStep, throwsStep]) {
      const { open, opened } = pages(true)
      const cell = (page: FakePage): Promise<string[]> =>
        page.wedged ? first() : Promise.resolve(['axe: still there'])
      expect(await onDrawingPage(open, cell, WATCH)).toEqual(['axe: still there'])
      expect(opened).toHaveLength(2)
    }
  })

  test('a throw on a drawing page is the cell failing', async () => {
    const { open, opened } = pages(false)
    await expect(onDrawingPage(open, throwsStep, WATCH)).rejects.toThrow('waitForSelector')
    expect(opened).toHaveLength(1)
  })
})
