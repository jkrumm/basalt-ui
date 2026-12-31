/**
 * Shell cycle 1's visual fixes, measured in a real browser on the v3 fixture
 * (`fixture/v3/scenarios/shell-chrome-mount.tsx`):
 * - at 390 a page with a long title and two actions leaves the title unclipped: the actions end the
 *   band under the header, where only the primary stays and the other folds into the one overflow menu;
 * - at 1800 the first content row starts one page gutter under the chrome's last rule, the band's
 *   when the page has one and the header's when it has none (owner review 1: the page top).
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import { providedSlots } from './fixture/v3/registry'
import type { FixtureSpec } from './fixture/spec'
import { PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'
import { slot } from './harness/slots'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const runnable = ready && ['shell-header-row'].every((s) => providedSlots().has(s))
const layout = runnable ? describe : describe.skip

const DESKTOP_1800: Viewport = { name: 'wide desktop', width: 1800, height: 1200 }

const specOf = (bar?: NonNullable<FixtureSpec['bar']>): FixtureSpec => ({
  sections: [
    {
      label: 'Main',
      items: [{ key: 'fleet', label: 'Fleet overview', active: true }],
    },
  ],
  // `sidebar` routes the spec to the shell-chrome scenario, which mounts the page body with or
  // without a `PageBar`.
  sidebar: {},
  ...(bar !== undefined && { bar }),
})

layout('the phone header keeps the title readable', () => {
  test('390: a title and two actions leave the title unclipped', async () => {
    const page = await openFixture(specOf({ actions: 2 }), PHONE)
    const m = await page.raw.evaluate(() => {
      const leaf = document.querySelector<HTMLElement>('[data-slot="page-breadcrumb-leaf"]')
      if (leaf === null) throw new Error('LAYOUT: no breadcrumb leaf')
      const buttons = [...document.querySelectorAll<HTMLElement>('[data-slot="page-actions"] > *')]
      return {
        clipped: leaf.scrollWidth - leaf.clientWidth,
        width: leaf.getBoundingClientRect().width,
        visible: buttons
          .filter((b) => b.getBoundingClientRect().width > 0)
          .map((b) => b.dataset['actionId'] ?? b.getAttribute('aria-label')),
      }
    })
    expect(m.clipped, 'the leaf is not truncated').toBeLessThanOrEqual(0)
    expect(m.visible, 'the primary and the overflow menu').toEqual(['action-0', 'More actions'])
  })
})

layout('a title-only PageBar in a shell draws no band', () => {
  for (const viewport of [DESKTOP_1800, PHONE]) {
    test(`${viewport.name}: 0 px of band, one h1, --basalt-page-bar-h reads 0`, async () => {
      const page = await openFixture(specOf({ title: 'Orders' }), viewport)
      await page.raw.waitForSelector(slot('section'))
      await page.settle()
      const m = await page.raw.evaluate(() => {
        const band = document.querySelector<HTMLElement>('[data-slot="page-bar"]')
        const main = document.querySelector<HTMLElement>('main') ?? document.body
        const raw = getComputedStyle(document.documentElement).getPropertyValue(
          '--basalt-page-bar-h',
        )
        const owner = [...document.querySelectorAll<HTMLElement>('*')].find(
          (el) => el.style.getPropertyValue('--basalt-page-bar-h') !== '',
        )
        return {
          bandHeight: band === null ? 0 : band.getBoundingClientRect().height,
          h1: main.querySelectorAll('h1').length,
          raw: raw.trim(),
          inline: owner?.style.getPropertyValue('--basalt-page-bar-h') ?? '',
        }
      })
      expect(m.bandHeight, 'no band element has height').toBe(0)
      expect(m.h1, 'the title stays as one h1').toBe(1)
      expect(parseFloat(m.inline || m.raw || '0'), '--basalt-page-bar-h reads 0').toBe(0)
    })
  }

  test('1800: a title-only page and a bar-less page start content at one height', async () => {
    const top = async (bar?: NonNullable<FixtureSpec['bar']>): Promise<number> => {
      const page = await openFixture(specOf(bar), DESKTOP_1800)
      await page.raw.waitForSelector(slot('section'))
      await page.settle()
      return page.raw.evaluate(
        (sel) => document.querySelector<HTMLElement>(sel)?.getBoundingClientRect().top ?? -1,
        slot('section'),
      )
    }
    const bare = await top()
    const titled = await top({ title: 'Orders' })
    expect(Math.abs(bare - titled)).toBeLessThanOrEqual(1)
  })
})

layout('content starts one gutter under the chrome', () => {
  const firstRow = async (
    bar?: NonNullable<FixtureSpec['bar']>,
  ): Promise<{ gap: number; gutter: number }> => {
    const page = await openFixture(specOf(bar), DESKTOP_1800)
    await page.raw.waitForSelector(slot('section'))
    await page.settle()
    return page.raw.evaluate((sectionSel) => {
      const section = document.querySelector<HTMLElement>(sectionSel)
      const header = document.querySelector<HTMLElement>('[data-slot="shell-header"]')
      const main = document.querySelector<HTMLElement>('[data-slot="page-main"]')
      if (section === null || header === null || main === null) throw new Error('LAYOUT: no page')
      const band = document.querySelector<HTMLElement>('[data-slot="page-bar"]')
      return {
        gap: section.getBoundingClientRect().top - (band ?? header).getBoundingClientRect().bottom,
        gutter: parseFloat(getComputedStyle(main).paddingLeft),
      }
    }, slot('section'))
  }

  test('1800: a band-less page and a page with a band both start one gutter under the last rule', async () => {
    const bare = await firstRow()
    const banded = await firstRow({ pills: 2 })
    expect(bare.gap).toBeCloseTo(bare.gutter, 0)
    expect(banded.gap).toBeCloseTo(banded.gutter, 0)
  })
})

layout('an article clears the sticky page bar', () => {
  for (const viewport of [{ ...DESKTOP_1800, height: 900 }, PHONE]) {
    test(`${viewport.width}: the table of contents stays visible while scrolling`, async () => {
      const spec: FixtureSpec = { ...specOf({ title: 'Article', actions: 1 }), article: true }
      const page = await openFixture(spec, viewport)
      await page.raw.waitForSelector('[data-slot="article-layout"]')
      // The rail is mounted but hidden below `@wide`, so wait for its entries, not for sight of them.
      await page.raw.waitForSelector('nav[aria-label="On this page"] a', { state: 'attached' })
      const geometry = await page.raw.evaluate(async (wide) => {
        const port = document.querySelector<HTMLElement>('[data-slot="shell-main"]')
        const bar = document.querySelector<HTMLElement>('[data-slot="page-bar"]')
        const target = wide
          ? document.querySelector<HTMLElement>('nav[aria-label="On this page"] > div')
          : [...document.querySelectorAll<HTMLButtonElement>('button')].find(
              (button) => button.textContent === 'On this page',
            )
        if (!port || !bar || !target) throw new Error('LAYOUT: missing article, bar or scrollport')
        port.scrollTop = 500
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        )
        const box = target.getBoundingClientRect()
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        // The rail scrolls its own overflow, so its last entry is reachable only if it ends on screen.
        const rail = wide
          ? document.querySelector('nav[aria-label="On this page"]')?.parentElement
          : null
        return {
          railEnd: rail
            ? rail.getBoundingClientRect().top + parseFloat(getComputedStyle(rail).maxHeight)
            : null,
          scrolled: port.scrollTop,
          gap: box.top - bar.getBoundingClientRect().bottom,
          bottom: box.bottom,
          viewport: window.innerHeight,
          visible: box.width > 0 && box.height > 0 && (hit === target || target.contains(hit)),
        }
      }, viewport.width > 800)
      expect(geometry.scrolled).toBeGreaterThan(400)
      expect(geometry.gap).toBeGreaterThanOrEqual(0)
      expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewport)
      expect(geometry.visible).toBe(true)
      if (geometry.railEnd !== null) expect(geometry.railEnd).toBeLessThanOrEqual(geometry.viewport)
    })
  }

  for (const viewport of [{ ...DESKTOP_1800, height: 900 }, PHONE]) {
    test(`${viewport.width}: a prose TOC jump clears the sticky bar`, async () => {
      const spec: FixtureSpec = { ...specOf({ title: 'Article', actions: 1 }), article: 'prose' }
      const page = await openFixture(spec, viewport, undefined, 'reduce')
      await page.raw.waitForSelector('nav[aria-label="On this page"] a[href="#prose-details"]', {
        state: 'attached',
      })
      if (viewport.width === PHONE.width) {
        await page.raw.getByRole('button', { name: 'On this page' }).click()
      }
      await page.raw
        .locator('nav[aria-label="On this page"] a[href="#prose-details"]:visible')
        .click()
      const geometry = await page.raw.evaluate(() => {
        const bar = document.querySelector<HTMLElement>('[data-slot="page-bar"]')
        const heading = document.getElementById('prose-details')
        const port = document.querySelector<HTMLElement>('[data-slot="shell-main"]')
        if (!bar || !heading || !port) throw new Error('LAYOUT: missing bar, heading or scrollport')
        return {
          gap: heading.getBoundingClientRect().top - bar.getBoundingClientRect().bottom,
          bottom: heading.getBoundingClientRect().bottom,
          viewport: window.innerHeight,
          scrolled: port.scrollTop,
          barHeight: bar.getBoundingClientRect().height,
          scrollPadding: parseFloat(getComputedStyle(port).scrollPaddingBlockStart),
          rhythm: parseFloat(getComputedStyle(heading).marginBlockStart),
        }
      })
      expect(geometry.scrolled).toBeGreaterThan(100)
      expect(geometry.barHeight).toBeGreaterThan(0)
      expect(geometry.scrollPadding).toBeCloseTo(geometry.barHeight, 0)
      expect(geometry.gap).toBeGreaterThanOrEqual(0)
      expect(geometry.gap).toBeCloseTo(geometry.rhythm, 0)
      expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewport)
    })
  }
})

/** The strip as drawn: the ancestors' labels, which are cut, the way up's box and the title's lines. */
async function stripOf(spec: FixtureSpec, viewport: Viewport) {
  const page = await openFixture(spec, viewport)
  await page.raw.waitForSelector('a[data-slot="page-breadcrumb-parent"]')
  await page.raw.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.settle()
  const strip = await page.raw.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-slot="shell-breadcrumb"]')!
    const parents = [...root.querySelectorAll<HTMLElement>('a[data-slot="page-breadcrumb-parent"]')]
    const leaf = root.querySelector<HTMLElement>('[data-slot="page-breadcrumb-leaf"]')!
    const up = parents.at(-1)!.getBoundingClientRect()
    return {
      parents: parents.map((el) => el.textContent),
      cut: parents.filter(
        (el) => el.querySelector('svg') === null && el.scrollWidth > el.clientWidth,
      ).length,
      chevron: parents.at(-1)!.querySelector('svg') !== null,
      upWidth: up.width,
      upHeight: up.height,
      titleLines: Math.round(
        leaf.getBoundingClientRect().height / parseFloat(getComputedStyle(leaf).lineHeight),
      ),
      sideways: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  return strip
}

const DEEP: FixtureSpec = {
  ...specOf({
    title: 'Denser Console',
    parent: [
      { label: 'Chats', href: '/chats' },
      { label: 'Products', href: '/products' },
      { label: 'software-factory', href: '/products/software-factory' },
    ],
  }),
  statusGroups: true,
}

layout('a deep trail folds instead of cutting its parents', () => {
  test('390: no parent label is cut, the title is one line and the way up is 44 px', async () => {
    const strip = await stripOf(DEEP, PHONE)
    expect(strip.cut).toBe(0)
    expect(strip.titleLines).toBe(1)
    expect(strip.upHeight).toBeGreaterThanOrEqual(44)
    expect(strip.upWidth).toBeGreaterThanOrEqual(44)
    expect(strip.sideways).toBeLessThanOrEqual(0)
  })

  test('800: the four crumbs show whole', async () => {
    const strip = await stripOf(DEEP, { ...PHONE, width: 800 })
    expect(strip.parents).toEqual(['Chats', 'Products', 'software-factory'])
    expect(strip.cut).toBe(0)
    expect(strip.chevron).toBe(false)
  })

  test('390: one short parent shows the path', async () => {
    const spec = specOf({ title: 'Subscriptions', parent: { label: 'Limits', href: '/limits' } })
    const strip = await stripOf(spec, PHONE)
    expect(strip.parents).toEqual(['Limits'])
    expect([strip.cut, strip.chevron, strip.titleLines]).toEqual([0, false, 1])
  })
})

layout('a crumb parent is an in-app link', () => {
  test('390: the strip shows the path, and a long name gives way before it', async () => {
    const title = 'Subscriptions of every account and seat in the whole organisation'
    const spec = specOf({ title, parent: { label: 'Limits', href: '/limits' } })
    const page = await openFixture(spec, PHONE)
    await page.raw.waitForSelector('a[data-slot="page-breadcrumb-parent"]')
    const strip = await page.raw.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="shell-breadcrumb"]')!
      const parent = root.querySelector<HTMLElement>('a[data-slot="page-breadcrumb-parent"]')!
      const leaf = root.querySelector<HTMLElement>('[data-slot="page-breadcrumb-leaf"]')!
      return {
        text: [...root.children].map((el) => el.textContent),
        parentCut: parent.scrollWidth - parent.clientWidth,
        leafEnd: leaf.getBoundingClientRect().right,
        viewport: window.innerWidth,
      }
    })
    expect(strip.text).toEqual(['Limits', '/', title])
    expect(strip.parentCut, 'the parent is not cut').toBeLessThanOrEqual(0)
    expect(strip.leafEnd).toBeLessThanOrEqual(strip.viewport)
  })

  for (const viewport of [DESKTOP_1800, PHONE]) {
    test(`${viewport.name}: a click keeps the document and the page's other search params`, async () => {
      const spec = {
        ...specOf({ title: 'Run 7', parent: { label: 'Runs', href: '/fleet?q=open' } }),
        entry: '/fleet?q=open&sel=7',
      }
      const page = await openFixture(spec, viewport)
      const parent = 'a[data-slot="page-breadcrumb-parent"]'
      await page.raw.waitForSelector(parent)
      await page.raw.evaluate(() => {
        ;(window as unknown as { __kept: boolean }).__kept = true
      })
      await page.raw.click(parent)
      await page.raw.waitForFunction(
        () => document.querySelector('[data-testid="location"]')?.textContent === '/fleet?q=open',
      )
      const kept = await page.raw.evaluate(
        () => (window as unknown as { __kept?: boolean }).__kept === true,
      )
      expect(kept, 'the click did not reload the document').toBe(true)
    })

    test(`${viewport.name}: after a click focus is in main`, async () => {
      const spec = {
        ...specOf({ title: 'Run 7', parent: { label: 'Runs', href: '/fleet?q=open' } }),
        entry: '/fleet?q=open&sel=7',
      }
      const page = await openFixture(spec, viewport)
      const parent = 'a[data-slot="page-breadcrumb-parent"]'
      await page.raw.waitForSelector(parent)
      expect(
        await page.raw.evaluate(
          (sel) => document.querySelector(sel)?.hasAttribute('aria-current'),
          parent,
        ),
      ).toBe(false)
      await page.raw.click(parent)
      await page.raw.waitForFunction(
        () => document.querySelector('[data-testid="location"]')?.textContent === '/fleet?q=open',
      )
      await page.raw.waitForFunction(
        () => document.activeElement?.closest('[data-slot="shell-main"]') !== null,
      )
    })
  }
})
