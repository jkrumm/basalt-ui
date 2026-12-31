/**
 * `AppShell chrome="native-overlay"` and `CommandPalette` in a real browser, on the v3 fixture
 * (`fixture/v3/scenarios/shell-native.tsx`).
 *
 * - under `native-overlay` the header is 52 tall and the first 80 px of it hold nothing; on the web it
 *   is the 48 token and there is no titlebar strip;
 * - `data-tauri-drag-region` is on `shell-header` alone, buttons never carry it, and the computed
 *   `app-region` is drag on the header and no-drag on every control in it;
 * - `expectShellInvariants` passes its `native` state;
 * - the palette opens on Mod+K inside the viewport at desktop and phone width, with no sideways
 *   overflow, and Escape closes it while the dialog under it stays;
 * - the search field stays where it is while the query narrows the list;
 * - on a touch phone and an upright tablet the sheet's list reaches the sheet's bottom edge.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import { expectShellInvariants } from '../../src/testing/shell-invariants'
import type { ShellInvariantsPage } from '../../src/testing/shell-invariants'
import { providedSlots } from './fixture/v3/registry'
import type { ShellNativeSpec } from './fixture/v3/scenarios/shell-native'
import { S } from './shell-slots'
import { PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'
import { slot } from './harness/slots'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const runnable =
  ready &&
  ['shell-header', 'shell-titlebar', 'command-palette'].every((name) => providedSlots().has(name))
const layout = runnable ? describe : describe.skip

const LAPTOP_1024: Viewport = { name: 'laptop 1024', width: 1024, height: 700 }
const LAPTOP_1200: Viewport = { name: 'laptop 1200', width: 1200, height: 800 }
const DESKTOP_1800: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }

const specOf = (
  shellNative: NonNullable<ShellNativeSpec['shellNative']> = {},
): ShellNativeSpec => ({
  sections: [],
  shellNative,
})

const HEADER = S('shell-header')
const TITLEBAR = S('shell-titlebar')

const open = (spec: ShellNativeSpec, viewport: Viewport): Promise<LayoutPage> =>
  openFixture(spec, viewport, '/', 'reduce', 'fine')

async function dragRegions(p: LayoutPage): Promise<string[]> {
  return p.raw.evaluate(() =>
    [...document.querySelectorAll('[data-tauri-drag-region]')].map(
      (el) => el.getAttribute('data-slot') ?? el.tagName.toLowerCase(),
    ),
  )
}

layout('chrome native-overlay', () => {
  for (const viewport of [LAPTOP_1024, LAPTOP_1200]) {
    test(`the header is 52 and the lead inset is 80 at ${viewport.width}x${viewport.height}`, async () => {
      const p = await open(specOf(), viewport)
      const header = (await p.box('header', HEADER)).box
      const titlebar = (await p.box('titlebar', TITLEBAR)).box
      expect(Math.round(header.height)).toBe(52)
      expect(Math.round(titlebar.width)).toBe(80)
      expect(Math.round(titlebar.left - header.left)).toBe(0)
      const next = await p.raw.evaluate(
        () =>
          document
            .querySelector('[data-slot="shell-titlebar"]')
            ?.nextElementSibling?.getBoundingClientRect().left,
      )
      expect(Math.round(next ?? 0)).toBeGreaterThanOrEqual(80)
      expect(await p.computed(slot('shell'), '--basalt-chrome-lead-inset')).toBe('80px')
    })

    test(`the lead inset is 0 in full screen at ${viewport.width}x${viewport.height}`, async () => {
      const p = await open(specOf(), viewport)
      await p.raw.evaluate(() =>
        document.querySelector('[data-slot="shell"]')?.setAttribute('data-window-fullscreen', ''),
      )
      expect(await p.computed(slot('shell'), '--basalt-chrome-lead-inset')).toBe('0px')
      expect(Math.round((await p.box('titlebar', TITLEBAR)).box.width)).toBe(0)
    })

    test(`the rail still starts under the header at ${viewport.width}`, async () => {
      const p = await open(specOf(), viewport)
      const header = (await p.box('header', HEADER)).box
      const rail = (await p.box('rail', S('shell-rail'))).box
      expect(Math.round(rail.top)).toBe(Math.round(header.bottom))
    })
  }

  test('the drag attribute is on shell-header alone and none on a button', async () => {
    const p = await open(specOf(), LAPTOP_1200)
    expect(await dragRegions(p)).toEqual(['shell-header'])
    expect(await p.raw.getAttribute(HEADER, 'data-tauri-drag-region')).toBe('deep')
    expect(await p.count('button[data-tauri-drag-region]')).toBe(0)
  })

  test('the header drags and every control in it opts out', async () => {
    const p = await open(specOf(), LAPTOP_1200)
    const region = (selector: string): Promise<string> =>
      p.raw.evaluate((sel) => {
        const el = document.querySelector(sel)
        if (el === null) return 'missing'
        const style = getComputedStyle(el)
        return style.getPropertyValue('app-region') || style.getPropertyValue('-webkit-app-region')
      }, selector)
    expect(await region(HEADER)).toBe('drag')
    expect(await region(`${HEADER} button`)).toBe('no-drag')
    expect(await region(`${S('shell-rail-toggle')} button`)).toBe('no-drag')
  })

  test('expectShellInvariants passes the native state, with both rail states', async () => {
    const p = await open(specOf(), LAPTOP_1200)
    await expectShellInvariants(p.raw as ShellInvariantsPage, {
      states: ['expanded', 'collapsed', 'native'],
    })
  })

  test('expectShellInvariants fails native on a web page, naming why', async () => {
    const p = await open(specOf({ chrome: 'web' }), LAPTOP_1200)
    let message = ''
    try {
      await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['native'] })
    } catch (error) {
      message = error instanceof Error ? error.message : String(error)
    }
    expect(message).toContain('not under chrome="native-overlay"')
  })

  test('a seeded drag attribute on a button fails the native state', async () => {
    const p = await open(specOf(), LAPTOP_1200)
    await p.raw.evaluate(() =>
      document
        .querySelector('[data-slot="shell-header"] button')
        ?.setAttribute('data-tauri-drag-region', ''),
    )
    let message = ''
    try {
      await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['native'] })
    } catch (error) {
      message = error instanceof Error ? error.message : String(error)
    }
    expect(message).toContain('data-tauri-drag-region must be on shell-header alone')
  })
})

layout('chrome web', () => {
  test('is the 48 token with no titlebar strip and no drag region', async () => {
    const p = await open(specOf({ chrome: 'web' }), LAPTOP_1200)
    expect(Math.round((await p.box('header', HEADER)).box.height)).toBe(48)
    expect(await p.count(TITLEBAR)).toBe(0)
    expect(await dragRegions(p)).toEqual([])
  })
})

layout('command palette', () => {
  const PALETTE = slot('command-palette')
  const ITEMS = `${PALETTE} [data-name="option-row"]`

  for (const viewport of [DESKTOP_1800, PHONE]) {
    test(`opens on Mod+K inside the window at ${viewport.width}x${viewport.height}`, async () => {
      const p = await open(specOf({ chrome: 'web' }), viewport)
      await p.raw.keyboard.press('ControlOrMeta+k')
      await p.waitFor(PALETTE)
      await p.raw.waitForSelector(ITEMS)
      // A phone gets the palette as a bottom sheet, wider screens a dialog.
      const dialog = (
        await p.box(
          'dialog',
          viewport.width < 840 ? '[data-name="sheet-content"]' : slot('dialog-content'),
        )
      ).box
      expect(dialog.left).toBeGreaterThanOrEqual(0)
      expect(dialog.right).toBeLessThanOrEqual(viewport.width)
      expect(dialog.top).toBeGreaterThanOrEqual(0)
      expect(dialog.bottom).toBeLessThanOrEqual(viewport.height)
      const rows = await p.boxes(ITEMS)
      expect(rows.length).toBeGreaterThan(3)
      for (const row of rows) {
        expect(row.left).toBeGreaterThanOrEqual(dialog.left - 1)
        expect(row.right).toBeLessThanOrEqual(dialog.right + 1)
      }
      const overflow = await p.horizontalOverflow()
      expect(overflow.documentScrollWidth).toBeLessThanOrEqual(overflow.viewportWidth)
    })
  }

  test('the search field keeps its position while the list shrinks', async () => {
    const p = await open(specOf({ chrome: 'web' }), DESKTOP_1800)
    await p.raw.keyboard.press('ControlOrMeta+k')
    await p.raw.waitForSelector(ITEMS)
    const field = `${PALETTE} input`
    const before = (await p.box('field', field)).box
    const all = await p.count(ITEMS)
    await p.raw.keyboard.type('deploy now')
    await p.raw.waitForFunction(
      (count) =>
        document.querySelectorAll('[data-slot="command-palette"] [data-name="option-row"]').length <
        count,
      all,
    )
    const after = (await p.box('field', field)).box
    expect(Math.round(after.top)).toBe(Math.round(before.top))
    expect(Math.round(before.top)).toBeLessThan(DESKTOP_1800.height / 3)
  })

  test('typing ranks the list and Enter runs the first row', async () => {
    const p = await open(specOf({ chrome: 'web' }), DESKTOP_1800)
    await p.raw.keyboard.press('ControlOrMeta+k')
    await p.raw.waitForSelector(ITEMS)
    await p.raw.keyboard.type('dep')
    await p.raw.waitForFunction(() =>
      document
        .querySelector('[data-slot="command-palette"] [data-name="option-row"]')
        ?.textContent?.startsWith('Deploy now'),
    )
    await p.raw.keyboard.press('Enter')
    await p.raw.waitForSelector(PALETTE, { state: 'detached' })
  })

  for (const [width, height] of [
    [800, 1280],
    [390, 844],
  ] as const) {
    test(`the sheet's list reaches its bottom edge at ${width}x${height}`, async () => {
      const spec = specOf({ chrome: 'web', paletteRows: 12 })
      const viewport: Viewport = { name: `touch ${width}`, width, height }
      const p = await openFixture(spec, viewport, '/', 'reduce', 'coarse')
      await p.raw.keyboard.press('ControlOrMeta+k')
      await p.raw.waitForSelector(ITEMS)
      const sheet = (await p.box('sheet', '[data-name="sheet-content"]')).box
      const list = (await p.box('list', slot('autocomplete-content'))).box
      expect(Math.round(sheet.bottom - list.bottom)).toBe(0)
      // The twelve rows fit this list, so none of them waits below a fold.
      const rows = await p.boxes(ITEMS)
      expect(rows.length).toBeGreaterThanOrEqual(12)
      expect(rows[11]?.bottom ?? height).toBeLessThanOrEqual(list.bottom)
    })
  }

  test('a jump from the palette hands focus to main', async () => {
    const p = await open(specOf({ chrome: 'web' }), DESKTOP_1800)
    // Focus on a control that outlives the jump (a rail link): the dialog hands focus back to it on close.
    await p.raw.getByRole('link', { name: 'Overview' }).first().focus()
    await p.raw.keyboard.press('ControlOrMeta+k')
    await p.raw.waitForSelector(ITEMS)
    await p.raw.keyboard.type('jobs')
    await p.raw.keyboard.press('Enter')
    await p.raw.waitForSelector(PALETTE, { state: 'detached' })
    await p.raw.waitForFunction(() =>
      document.querySelector('[aria-current="page"]')?.textContent?.includes('Jobs'),
    )
    await p.raw.waitForFunction(() => document.activeElement?.id === 'shell-main')
  })

  const openPreview = async (viewport: Viewport): Promise<LayoutPage> => {
    const p = await open(specOf({ chrome: 'web', palettePreview: true }), viewport)
    await p.raw.keyboard.press('ControlOrMeta+k')
    await p.raw.waitForSelector('[data-slot="command-palette"] input')
    await p.raw.waitForSelector('[data-slot="command-palette"] [data-name="option-row"]')
    await p.raw.keyboard.type('tablet')
    await p.raw.waitForSelector('[data-slot="command-palette-list"] mark')
    return p
  }
  const PREVIEW = '[data-slot="command-palette-preview"]'
  const LIST = '[data-slot="command-palette-list"]'

  for (const viewport of [LAPTOP_1200, DESKTOP_1800]) {
    test(`the preview stands beside the list in a wide dialog at ${viewport.width}`, async () => {
      const p = await openPreview(viewport)
      const dialog = (await p.box('dialog', '[data-slot="dialog-content"]')).box
      expect(dialog.width).toBeGreaterThanOrEqual(760)
      expect(dialog.width).toBeLessThanOrEqual(1024)
      const list = (await p.box('list', LIST)).box
      const pane = (await p.box('pane', PREVIEW)).box
      expect(pane.left).toBeGreaterThanOrEqual(list.right)
      expect(Math.round(pane.top)).toBe(Math.round(list.top))
      expect(Math.round(pane.height)).toBe(Math.round(list.height))
      // The long first passage scrolls in the pane alone.
      expect(
        await p.raw.evaluate((selector) => {
          const node = document.querySelector(selector)
          return node !== null && node.scrollHeight > node.clientHeight
        }, PREVIEW),
      ).toBe(true)
      await p.raw.keyboard.press('ArrowDown')
      await p.raw.waitForFunction(
        (selector) => document.querySelector(selector)?.textContent?.includes('part 2') === true,
        PREVIEW,
      )
      const after = (await p.box('dialog', '[data-slot="dialog-content"]')).box
      expect(Math.round(after.height)).toBe(Math.round(dialog.height))
      expect(await p.raw.evaluate(() => document.activeElement?.tagName)).toBe('INPUT')
    })
  }

  test('below 1200 px the list stands alone', async () => {
    const p = await openPreview(LAPTOP_1024)
    expect(await p.raw.evaluate((selector) => document.querySelector(selector), PREVIEW)).toBeNull()
    const dialog = (await p.box('dialog', '[data-slot="dialog-content"]')).box
    expect(dialog.width).toBeLessThan(760)
  })

  test('Escape closes the palette and the dialog under it stays', async () => {
    const p = await open(specOf({ chrome: 'web', dialogUnder: true }), DESKTOP_1800)
    await p.raw.waitForSelector('text=Underneath')
    await p.raw.keyboard.press('ControlOrMeta+k')
    await p.raw.waitForSelector(ITEMS)
    await p.raw.keyboard.press('Escape')
    await p.raw.waitForSelector(PALETTE, { state: 'detached' })
    expect(
      await p.raw.evaluate(() =>
        document.querySelector('[data-slot="dialog-content"]')?.textContent?.includes('Underneath'),
      ),
    ).toBe(true)
  })
})

/** The alpha of an element's computed background, read off a 1 px canvas, and its backdrop filter. */
async function paint(p: LayoutPage, selector: string): Promise<{ alpha: number; blur: string }> {
  return p.raw.evaluate((query) => {
    const el = document.querySelector(query)
    if (el === null) throw new Error(`LAYOUT: no ${query}`)
    const style = getComputedStyle(el)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')
    if (context === null) throw new Error('LAYOUT: no 2d context')
    context.fillStyle = style.backgroundColor
    context.fillRect(0, 0, 1, 1)
    return {
      alpha: (context.getImageData(0, 0, 1, 1).data[3] ?? 0) / 255,
      blur: style.backdropFilter,
    }
  }, selector)
}

layout('material glass', () => {
  const ROOT = '[data-slot="shell"]'
  const RAIL = '[data-slot="shell-rail"]'
  const SURFACE = '[data-slot="shell-surface"]'

  for (const chrome of ['web', 'native-overlay'] as const) {
    test(`the frame behind the rail and the header is translucent and blurs under ${chrome}`, async () => {
      const p = await open(specOf({ chrome, material: 'glass' }), LAPTOP_1200)
      const root = await paint(p, ROOT)
      expect(root.alpha).toBeLessThan(0.9)
      expect(root.alpha).toBeGreaterThan(0.5)
      expect(root.blur).toContain('blur(')
      expect((await paint(p, '[data-slot="shell-header"]')).alpha).toBe(0)
      expect((await paint(p, RAIL)).alpha).toBe(0)
      expect((await paint(p, SURFACE)).alpha).toBe(1)
    })

    test(`solid stays opaque under ${chrome}`, async () => {
      const p = await open(specOf({ chrome }), LAPTOP_1200)
      expect(await paint(p, ROOT)).toEqual({ alpha: 1, blur: 'none' })
    })
  }

  test('the phone header and section bar take the same frame tint', async () => {
    const p = await open(specOf({ chrome: 'web', material: 'glass' }), PHONE)
    expect((await paint(p, ROOT)).alpha).toBeLessThan(0.9)
    expect((await paint(p, '[data-slot="shell-header"]')).alpha).toBe(0)
    expect((await paint(p, '[data-slot="shell-phone-bar-host"] > div')).alpha).toBe(0)
  })

  test('the phone section tray is translucent, and solid under reduced transparency', async () => {
    const p = await open(specOf({ chrome: 'web', material: 'glass', groups: true }), PHONE)
    const SHEET = '[data-name="shell-phone-sheet"]'
    await p.raw.click('[data-slot="shell-phone-bar"] button[aria-expanded]')
    await p.raw.waitForSelector(SHEET)
    const tray = await paint(p, SHEET)
    expect(tray.alpha).toBeLessThan(0.9)
    expect(tray.alpha).toBeGreaterThan(0.5)
    expect(tray.blur).toContain('blur(')
    const session = await p.raw.context().newCDPSession(p.raw)
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    })
    try {
      expect(await paint(p, SHEET)).toEqual({ alpha: 1, blur: 'none' })
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
      await session.detach()
    }
  })

  test('a reader who asks for reduced transparency gets the solid frame', async () => {
    const p = await open(specOf({ material: 'glass' }), LAPTOP_1200)
    const session = await p.raw.context().newCDPSession(p.raw)
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    })
    try {
      expect(await paint(p, ROOT)).toEqual({ alpha: 1, blur: 'none' })
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
      await session.detach()
    }
  })
})
