/**
 * `Tree` in real Chrome: the ARIA tree pattern by keyboard (arrows, Home, End, typeahead, expand,
 * collapse), selection, rename in place, a native drag onto a folder, the filter that opens the
 * parents of a match, axe in both schemes, the one menu with an app action, favorites, a hidden node
 * and a custom icon that survive a reload, and 10,000 nodes that stay windowed with sticky parents.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const WIDE: Viewport = { name: 'wide', width: 1280, height: 800 }

type AxeResult = { violations: { id: string; impact: string; nodes: { html: string }[] }[] }

let html = ''
let routed = ''
let scratch = ''
let axeSource = ''

const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

/** One fixture as a self-contained document: its Tailwind sheet and its bundled script. */
async function documentOf(name: string): Promise<string> {
  const cssOut = join(scratch, `${name}.generated.css`)
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, `${name}.css`), '--output', cssOut],
    {
      cwd: REPO_ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  )
  if (css.exitCode !== 0) throw new Error(`${name}: tailwind failed:\n${css.stderr.toString()}`)
  const build = await Bun.build({
    entrypoints: [join(FIXTURE_DIR, `${name}-fixture.tsx`)],
    target: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success)
    throw new Error(`${name}: the fixture did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs[0]!.text()
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>tree</title><style>${readFileSync(cssOut, 'utf8')}</style></head>` +
    `<body><div id="root"></div><script>window.TREE_MODE = "MODE"</script><script type="module">${inlineScript(js)}</script></body></html>`
  )
}

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'tree-layout-'))
  axeSource = readFileSync(join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
  html = await documentOf('tree')
  routed = await documentOf('tree-route')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

async function open(
  mode: 'small' | 'big' | 'links' | 'reveal' | 'free' = 'small',
): Promise<LayoutPage> {
  const page = await openDocument(html.replace('"MODE"', JSON.stringify(mode)), WIDE, {
    pointer: 'fine',
  })
  await page.raw.waitForSelector('[role="treeitem"]')
  await page.raw.evaluate(() => localStorage.clear())
  await page.raw.reload()
  await page.raw.waitForSelector('[role="treeitem"]')
  await page.settle()
  return page
}

const item = (page: LayoutPage, name: string) =>
  page.raw.locator(`[role="treeitem"][aria-label="${name}"]`)
const names = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[role="treeitem"]')].map(
      (el) => el.getAttribute('aria-label') ?? '',
    ),
  )
const press = async (page: LayoutPage, key: string): Promise<void> => {
  await page.raw.keyboard.press(key)
  await page.settle()
}
/** The engine moves DOM focus after a short poll for the row element: wait for it. */
async function focusOn(page: LayoutPage, name: string): Promise<void> {
  await page.raw.waitForFunction(
    (n) => document.activeElement?.getAttribute('aria-label') === n,
    name,
    { timeout: 3000 },
  )
}
async function menu(page: LayoutPage, name: string, action: string): Promise<void> {
  await item(page, name).click({ button: 'right' })
  await page.raw.getByRole('menuitem', { name: action }).click()
  await page.settle()
}

layout('tree', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`an ARIA tree that axe passes in ${scheme}`, async () => {
      const page = await open()
      if (scheme === 'dark')
        await page.raw.evaluate(() => (document.documentElement.dataset['theme'] = 'dark'))
      await item(page, 'src').click()
      await page.settle()
      expect(await page.raw.locator('[role="tree"]').getAttribute('aria-label')).toBe('Files')
      expect(await item(page, 'src').getAttribute('aria-expanded')).toBe('true')
      expect(await item(page, 'ui').getAttribute('aria-level')).toBe('2')
      await page.raw.addScriptTag({ content: axeSource })
      const violations = await page.raw.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: () => Promise<AxeResult> } }).axe
        const result = await axe.run()
        return result.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html).join(' | ')}`)
      })
      expect(violations).toEqual([])
    })
  }

  test('the keyboard walks the tree: arrows, expand, collapse, Home, End and typeahead', async () => {
    const page = await open()
    await item(page, 'src').click()
    await page.settle()
    await press(page, 'ArrowDown')
    await focusOn(page, 'ui')
    await press(page, 'ArrowRight')
    expect(await item(page, 'ui').getAttribute('aria-expanded')).toBe('true')
    await press(page, 'ArrowRight')
    await focusOn(page, 'button.tsx')
    await press(page, 'ArrowLeft')
    await focusOn(page, 'ui')
    await press(page, 'ArrowLeft')
    expect(await item(page, 'ui').getAttribute('aria-expanded')).toBe('false')
    await press(page, 'End')
    await focusOn(page, 'package.json')
    await press(page, 'Home')
    await focusOn(page, 'src')
    await press(page, 'r')
    await focusOn(page, 'README.md')
    await press(page, 'Enter')
    expect(await page.raw.getByTestId('tree-active').textContent()).toBe('README.md')
  })

  test('a click selects one node, Ctrl or Cmd click adds one', async () => {
    const page = await open()
    await item(page, 'README.md').click()
    await item(page, 'package.json').click({ modifiers: ['ControlOrMeta'] })
    await page.settle()
    expect(await item(page, 'README.md').getAttribute('aria-selected')).toBe('true')
    expect(await item(page, 'package.json').getAttribute('aria-selected')).toBe('true')
    await item(page, 'docs').click()
    await page.settle()
    expect(await item(page, 'README.md').getAttribute('aria-selected')).toBe('false')
    expect(await item(page, 'docs').getAttribute('aria-selected')).toBe('true')
  })

  test('F2 renames in place and Enter keeps the name', async () => {
    const page = await open()
    await item(page, 'README.md').click()
    await press(page, 'F2')
    await page.raw.waitForSelector('[role="treeitem"] input')
    // Typed key by key: the name is selected once, so the keystrokes replace it and keep each other.
    await page.raw.keyboard.type('NOTES.md', { delay: 20 })
    await press(page, 'Enter')
    expect(await names(page)).toContain('NOTES.md')
    expect(await names(page)).not.toContain('README.md')
  })

  test('Reveal in tree on a filter match clears the filter and opens its parents', async () => {
    const page = await open()
    await page.raw.getByRole('button', { name: 'Filter by name' }).click()
    await page.raw.getByRole('textbox', { name: 'Filter by name' }).fill('menu')
    await page.settle()
    await menu(page, 'menu.tsx', 'Reveal in tree')
    expect(await page.raw.getByRole('textbox', { name: 'Filter by name' }).inputValue()).toBe('')
    expect(await names(page)).toContain('README.md')
    expect(await item(page, 'ui').getAttribute('aria-expanded')).toBe('true')
    expect(await item(page, 'menu.tsx').getAttribute('aria-selected')).toBe('true')
  })

  test('Delete removes the focused node', async () => {
    const page = await open()
    await item(page, 'package.json').click()
    await press(page, 'Delete')
    expect(await names(page)).not.toContain('package.json')
  })

  test('a drag onto a folder moves the node into it', async () => {
    const page = await open()
    const from = (await item(page, 'README.md').boundingBox())!
    const to = (await item(page, 'docs').boundingBox())!
    await page.raw.mouse.move(from.x + 40, from.y + from.height / 2)
    await page.raw.mouse.down()
    await page.raw.mouse.move(from.x + 50, from.y + from.height / 2 - 6, { steps: 3 })
    await page.raw.mouse.move(to.x + 60, to.y + to.height / 2, { steps: 8 })
    await page.raw.mouse.move(to.x + 62, to.y + to.height / 2, { steps: 2 })
    await page.raw.mouse.up()
    await page.settle()
    if ((await item(page, 'docs').getAttribute('aria-expanded')) !== 'true')
      await item(page, 'docs').click()
    await page.settle()
    expect(await item(page, 'README.md').getAttribute('aria-level')).toBe('2')
    const order = await names(page)
    expect(order.indexOf('README.md')).toBeGreaterThan(order.indexOf('docs'))
  })

  test('a cut label shows whole on hover and on keyboard focus, a whole one shows nothing', async () => {
    const page = await open()
    const tip = page.raw.locator('[role="tooltip"]')
    await item(page, 'package.json').hover()
    await page.raw.waitForTimeout(900)
    expect(await tip.count()).toBe(0)

    await page.raw.evaluate(() => {
      document.querySelector<HTMLElement>('[data-testid="tree-frame"]')!.style.width = '96px'
    })
    await page.raw.mouse.move(600, 600)
    await item(page, 'package.json').hover()
    await tip.waitFor({ timeout: 3000 })
    expect(await tip.textContent()).toBe('package.json')
    await page.raw.screenshot({ path: process.env['SHOT'] ?? join(scratch, 'cut.png') })
    await page.raw.mouse.move(600, 600)
    await tip.waitFor({ state: 'detached', timeout: 3000 })

    await item(page, 'docs').click()
    await press(page, 'End')
    await focusOn(page, 'package.json')
    await tip.waitFor({ timeout: 3000 })
    expect(await tip.textContent()).toBe('package.json')
    await press(page, 'ArrowUp')
    await focusOn(page, 'README.md')
    await page.raw.waitForFunction(
      () => document.querySelector('[role="tooltip"]')?.textContent === 'README.md',
      undefined,
      { timeout: 3000 },
    )
  }, 30_000)

  test('the filter keeps the matches and opens their parents', async () => {
    const page = await open()
    await page.raw.getByRole('button', { name: 'Filter by name' }).click()
    await page.raw.getByRole('textbox', { name: 'Filter by name' }).fill('menu')
    await page.settle()
    expect(await names(page)).toEqual(['src', 'ui', 'menu.tsx'])
    await page.raw.getByRole('textbox', { name: 'Filter by name' }).fill('zzz')
    await page.settle()
    expect(await page.raw.locator('[data-slot="tree"]').textContent()).toContain('Nothing matches')
  })

  test('an app action joins the menu; a favorite, a hidden node and an icon survive a reload', async () => {
    const page = await open()
    await menu(page, 'README.md', 'Pin note')
    expect(await page.raw.getByTestId('tree-note').textContent()).toBe('pinned README.md')
    await menu(page, 'docs', 'Add to favorites')
    await menu(page, 'package.json', 'Hide')
    await menu(page, 'README.md', 'Icon and color…')
    await page.raw.getByRole('button', { name: 'star' }).click()
    await page.raw.getByRole('button', { name: 'Done' }).click()
    await page.settle()
    const check = async (): Promise<void> => {
      expect(await page.raw.locator('[data-tree="favorites"]').textContent()).toContain('docs')
      expect(await names(page)).not.toContain('package.json')
      expect(await item(page, 'README.md').locator('svg[data-icon="star"]').count()).toBe(1)
    }
    await check()
    await page.raw.reload()
    await page.raw.waitForSelector('[role="treeitem"]')
    await page.settle()
    await check()
  })

  test('10,000 nodes stay windowed, and the open parents stick while their children scroll', async () => {
    const page = await open('big')
    await menu(page, 'package-0', 'Expand all below')
    await page.raw.waitForFunction(() => document.querySelectorAll('[role="treeitem"]').length > 20)
    const scroller = page.raw.locator('[role="tree"]')
    await scroller.evaluate((el) => el.scrollTo({ top: 3000 }))
    await page.settle()
    const rows = await page.raw.locator('[role="treeitem"]').count()
    expect(rows).toBeLessThan(100)
    expect(rows).toBeGreaterThan(10)
    const sticky = await page.raw.locator('[data-tree="sticky"]').textContent()
    expect(sticky).toContain('package-0')
    await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    await page.settle()
    expect(await names(page)).toContain('package-19')
  })

  test('records the frames of a 10,000-node scroll (numbers for the pull request, not a gate)', async () => {
    const page = await open('big')
    await menu(page, 'package-0', 'Expand all below')
    await page.raw.waitForFunction(() => document.querySelectorAll('[role="treeitem"]').length > 20)
    const frames = await page.raw.evaluate(
      () =>
        new Promise<{
          frames: number
          median: number
          p95: number
          max: number
          longFrames: number[]
        }>((done) => {
          const el = document.querySelector<HTMLElement>('[role="tree"]')!
          const long: number[] = []
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) long.push(Math.round(entry.duration))
          })
          try {
            observer.observe({ type: 'long-animation-frame' })
          } catch {
            // an engine without the entry type records none
          }
          const gaps: number[] = []
          let last = performance.now()
          let n = 0
          const step = (t: number): void => {
            gaps.push(t - last)
            last = t
            el.scrollTop += 48
            n += 1
            if (n < 240) {
              requestAnimationFrame(step)
              return
            }
            observer.disconnect()
            const sorted = gaps.slice(5).toSorted((a, b) => a - b)
            const at = (q: number): number =>
              Math.round((sorted[Math.floor(sorted.length * q)] ?? 0) * 10) / 10
            done({
              frames: sorted.length,
              median: at(0.5),
              p95: at(0.95),
              max: at(0.999),
              longFrames: long,
            })
          }
          requestAnimationFrame(step)
        }),
    )
    // oxlint-disable-next-line no-console -- the frame numbers go into the pull request, read from this run's output
    console.log(`[tree-scroll] ${JSON.stringify(frames)}`)
    expect(frames.frames).toBeGreaterThan(200)
  })
})

layout('tree rows with a page', () => {
  const hash = (page: LayoutPage): Promise<string> => page.raw.evaluate(() => location.hash)
  /** A point of the row, from its start edge, and what a click there would hit. */
  const at = (page: LayoutPage, name: string, x: number) =>
    page.raw.evaluate(
      ([n, dx]) => {
        const row = document.querySelector(`[role="treeitem"][aria-label="${n}"]`)!
        const box = row.getBoundingClientRect()
        const point = { x: box.left + (dx as number), y: box.top + box.height / 2 }
        const hit = document.elementFromPoint(point.x, point.y)
        return { ...point, tag: hit?.closest('a, button')?.tagName ?? '' }
      },
      [name, x] as const,
    )

  test('the link covers the row, under the chevron and the menu button', async () => {
    const page = await open('links')
    const indent = await at(page, 'README.md', 4)
    // A folder's chevron sits above the link.
    expect((await at(page, 'src', 16)).tag).toBe('')
    const middle = await at(page, 'README.md', 160)
    // Just before the menu button at the row's end.
    const width = (await item(page, 'README.md').boundingBox())!.width
    const end = await at(page, 'README.md', width - 36)
    const menu = await at(page, 'README.md', width - 14)
    expect([indent.tag, middle.tag, end.tag, menu.tag]).toEqual(['A', 'A', 'A', 'BUTTON'])

    await item(page, 'src').locator('span[aria-hidden="true"]').first().click()
    await page.settle()
    expect(await item(page, 'src').getAttribute('aria-expanded')).toBe('true')
    expect(await hash(page)).toBe('')

    await item(page, 'src').hover()
    await item(page, 'src').getByRole('button', { name: 'Actions for src' }).click()
    await page.raw.waitForSelector('[role="menu"]')
    expect(await hash(page)).toBe('')
    await press(page, 'Escape')

    // The open folder moved the rows below it.
    const moved = await at(page, 'README.md', 4)
    await page.raw.mouse.click(moved.x, moved.y)
    await page.settle()
    expect(await hash(page)).toBe('#README.md')
  }, 30_000)

  test('Enter follows the link; a modified click leaves this page alone', async () => {
    const page = await open('links')
    await item(page, 'README.md').click({ modifiers: ['Shift'] })
    await page.settle()
    expect(await hash(page)).toBe('')
    expect(await item(page, 'README.md').getAttribute('aria-selected')).toBe('false')

    await item(page, 'package.json').click()
    await page.settle()
    expect(await hash(page)).toBe('#package.json')
    await focusOn(page, 'package.json')
    await press(page, 'ArrowUp')
    await focusOn(page, 'README.md')
    await press(page, 'Enter')
    expect(await hash(page)).toBe('#README.md')
  }, 30_000)
})

layout('tree with an active node', () => {
  /** Whether the row is what a click at its middle would hit: inside every scroller, under nothing. */
  const inView = (page: LayoutPage, name: string): Promise<boolean> =>
    page.raw.evaluate((n) => {
      const row = document.querySelector(`[role="treeitem"][aria-label="${n}"]`)
      if (row === null) return false
      const box = row.getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return hit !== null && row.contains(hit)
    }, name)

  for (const mode of ['reveal', 'free'] as const) {
    test(`takes the Tab stop and is revealed, ${mode === 'free' ? 'unbounded' : 'bounded'}`, async () => {
      const page = await open(mode)
      expect(await item(page, 'f-4-10.ts').getAttribute('tabindex')).toBe('0')
      expect(await inView(page, 'f-4-10.ts')).toBe(true)
      for (const [button, name] of [
        ['up', 'f-1-3.ts'],
        ['down', 'f-5-15.ts'],
        ['up', 'f-1-3.ts'],
      ] as const) {
        await page.raw.getByRole('button', { name: button }).click()
        await page.settle()
        await page.settle()
        expect([name, await inView(page, name)]).toEqual([name, true])
        expect(await item(page, name).getAttribute('tabindex')).toBe('0')
      }
    }, 30_000)
  }
})

layout('tree in the rail of a routed shell', () => {
  const rail = '[data-slot="shell-rail-viewport"]'
  /** Whether the row is what a click at its middle would hit, and the rail's offset. */
  const look = (page: LayoutPage, name: string) =>
    page.raw.evaluate(
      ([n, sel]) => {
        const row = document.querySelector(`[role="treeitem"][aria-label="${n}"]`)!
        const box = row.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        return {
          inView: hit !== null && row.contains(hit),
          top: document.querySelector(sel!)!.scrollTop,
        }
      },
      [name, rail] as const,
    )

  test('a followed link reveals its row, back restores the rail', async () => {
    const page = await openDocument(routed, WIDE, { pointer: 'fine' })
    await page.raw.waitForSelector('[role="treeitem"][data-active]')
    await page.settle()
    const before = await look(page, 'f-2-10.ts')
    expect(before.inView).toBe(true)

    await page.raw.getByRole('link', { name: 'go far' }).click()
    await page.settle()
    await page.settle()
    const after = await look(page, 'f-6-15.ts')
    expect(after.inView).toBe(true)
    expect(after.top).toBeGreaterThan(before.top)

    await page.raw.evaluate(() => (window as unknown as { back: () => void }).back())
    await page.settle()
    await page.settle()
    expect(await look(page, 'f-2-10.ts')).toEqual(before)
  }, 30_000)
})
