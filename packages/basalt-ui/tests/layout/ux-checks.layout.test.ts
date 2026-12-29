/**
 * `ux` from `basalt-ui/testing` in a real browser. Focus return, the narrow width and repeated visits run
 * on the built playground, the two write checks on a fixture that fetches. Each check passes on the sound
 * page and catches one planted fault.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Page } from 'playwright-core'
import { ux } from '../../src/testing/ux'
import { serveUxFixture } from './fixture/ux-checks-fixture'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { Viewport } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const DESKTOP: Viewport = { name: 'desktop', width: 1280, height: 900 }
// The button that opens the "Edit record" dialog, tagged by `onOverlays`.
const TRIGGER = '[data-ux-trigger]'

let playground: PlaygroundServer | undefined
let fixture: PlaygroundServer | undefined

beforeAll(() => {
  if (!ready) return
  playground = servePlayground('ux-checks')
  fixture = serveUxFixture()
}, BUILD_BUDGET_MS)

afterAll(() => {
  void playground?.stop(true)
  void fixture?.stop(true)
})

async function open(url: URL, waitFor: string, plant?: () => void): Promise<Page> {
  const page = await openDocument('<!doctype html><html><body></body></html>', DESKTOP)
  if (plant !== undefined) await page.raw.addInitScript(plant)
  await page.raw.goto(url.href)
  await page.raw.waitForSelector(waitFor)
  return page.raw
}

const onPlayground = (path: string, plant?: () => void): Promise<Page> =>
  open(new URL(path, playground!.url), '[data-slot="page"]', plant)

async function onOverlays(plant?: () => void): Promise<Page> {
  const page = await onPlayground('/kit/overlays', plant)
  await page
    .getByRole('button', { name: 'Edit record', exact: true })
    .evaluate((el) => el.setAttribute('data-ux-trigger', ''))
  return page
}

async function failure(check: Promise<void>): Promise<string> {
  try {
    await check
    return ''
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

layout('ux.focusReturns', () => {
  test('a playground dialog gives focus back to its trigger', async () => {
    await ux.focusReturns(await onOverlays(), { open: TRIGGER })
  })

  test('catches a page that drops focus on Escape', async () => {
    const page = await onOverlays()
    await page.evaluate(() => {
      addEventListener(
        'keyup',
        (event) => {
          if ((event as KeyboardEvent).key !== 'Escape') return
          setTimeout(() => (document.activeElement as HTMLElement | null)?.blur(), 300)
        },
        true,
      )
    })
    expect(await failure(ux.focusReturns(page, { open: TRIGGER }))).toContain('after Escape')
  })
})

layout('ux.reachableAt', () => {
  for (const path of ['/kit/overlays', '/kit/controls']) {
    test(`${path} keeps every control in reach at 320px`, async () => {
      await ux.reachableAt(await onPlayground(path))
    })
  }

  test('catches a layer that covers a control', async () => {
    const page = await onPlayground('/kit/overlays', () => {
      addEventListener('DOMContentLoaded', () => {
        const cover = document.createElement('div')
        cover.style.cssText = 'position:fixed;inset:0;z-index:9999'
        document.body.append(cover)
      })
    })
    expect(await failure(ux.reachableAt(page))).toContain('covered by div')
  })

  test('catches a document that scrolls sideways', async () => {
    const page = await onPlayground('/kit/overlays', () => {
      addEventListener('DOMContentLoaded', () => {
        const wide = document.createElement('div')
        wide.style.cssText = 'width:600px;height:1px'
        document.body.append(wide)
      })
    })
    expect(await failure(ux.reachableAt(page))).toContain('px wide')
  })
})

layout('ux.visitsDoNotGrow', () => {
  const visit = (page: Page) => async (): Promise<void> => {
    await page.click(TRIGGER)
    await page.waitForSelector('[role="dialog"]')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role="dialog"]', { state: 'detached' })
  }

  test('opening and closing a playground dialog leaves nothing behind', async () => {
    const page = await onOverlays()
    await ux.visitsDoNotGrow(page, { visit: visit(page), times: 12 })
  })

  test('catches nodes every visit leaves in the document', async () => {
    const page = await onOverlays()
    const leak = async (): Promise<void> => {
      await page.evaluate(() => {
        for (let i = 0; i < 40; i++) document.body.append(document.createElement('i'))
      })
    }
    expect(await failure(ux.visitsDoNotGrow(page, { visit: leak, times: 12 }))).toContain('growth')
  })
})

layout('ux writes', () => {
  const writes = '**/api/name'

  async function form(fault?: string) {
    const url = new URL(fault === undefined ? '/' : `/?fault=${fault}`, fixture!.url)
    const page = await open(url, '#name')
    const input = page.locator('#name')
    await page.waitForFunction(() => document.getElementById('saved')?.textContent !== '')
    return {
      page,
      writes,
      edit: async (value: string): Promise<void> => {
        await input.fill(value)
        await input.press('Tab')
      },
      read: async (): Promise<string> => (await page.locator('#saved').textContent()) ?? '',
    }
  }

  test('lastEditWins passes a page that queues its writes', async () => {
    const { page, ...options } = await form()
    await ux.lastEditWins(page, options)
  })

  test('lastEditWins catches two writes in flight at once', async () => {
    const { page, ...options } = await form('race')
    expect(await failure(ux.lastEditWins(page, options))).toContain('not the second edit')
  })

  test('failedWriteShown passes a page that reports the failure', async () => {
    const { page, ...options } = await form()
    await ux.failedWriteShown(page, options)
  })

  test('failedWriteShown catches a swallowed failure', async () => {
    const { page, ...options } = await form('silent')
    expect(await failure(ux.failedWriteShown(page, options))).toContain('no message appeared')
  })
})
