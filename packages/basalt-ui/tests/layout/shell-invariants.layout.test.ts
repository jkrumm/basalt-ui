/**
 * `expectShellInvariants` against the real v3 shell in a browser: it passes on the shell-chrome
 * scenario (rail, settings and account rows) in both rail states at 1800x1200 and 390x844, and it
 * fails when one offender is seeded into the footer.
 *
 * The seeded offender rewrites the footer's bottom padding to 2 px, below the rail's horizontal
 * padding, which is the shutterflow defect the footer-inset rule was written for.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { expectShellInvariants } from '../../src/testing/shell-invariants'
import type { ShellInvariantsPage } from '../../src/testing/shell-invariants'
import type { ShellChromeSpec } from './fixture/v3/scenarios/shell-chrome'
import { providedSlots } from './fixture/v3/registry'
import { closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { Viewport } from './harness'
import { acquireShellTarget } from './shell-target'

acquireShellTarget()
const ready = await initLayoutSuite()

afterAll(closeLayoutSuite)

const runnable =
  ready &&
  ['shell-rail', 'shell-rail-footer', 'shell-rail-row', 'shell-header'].every((name) =>
    providedSlots().has(name),
  )
const layout = runnable ? describe : describe.skip

const DESKTOP_1800: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
const PHONE_390: Viewport = { name: 'phone 390', width: 390, height: 844 }

const SPEC: ShellChromeSpec = {
  sections: [
    {
      label: '',
      items: [
        { key: 'home', label: 'Home' },
        { key: 'runs', label: 'Runs' },
        { key: 'jobs', label: 'Jobs' },
        { key: 'reports', label: 'Reports' },
      ],
    },
  ],
  sidebar: { account: true, settings: 1 },
}

layout('expectShellInvariants — real shell', () => {
  for (const viewport of [DESKTOP_1800, PHONE_390]) {
    test(`holds in both rail states at ${viewport.width}x${viewport.height}`, async () => {
      const p = await openFixture(SPEC, viewport)
      await expectShellInvariants(p.raw as ShellInvariantsPage, {
        states: ['expanded', 'collapsed'],
      })
    })
  }

  test('holds on a phone with a lit count on the section bar: the overhang clips nothing', async () => {
    const lit: ShellChromeSpec = {
      ...SPEC,
      sections: [
        {
          label: '',
          items: [
            { key: 'home', label: 'Home' },
            { key: 'runs', label: 'Runs', count: 128 },
          ],
        },
      ],
    }
    const p = await openFixture(lit, PHONE_390)
    expect(await p.count('[data-slot="shell-phone-bar"] [aria-hidden="true"].absolute')).toBe(1)
    await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['expanded'] })
  })

  for (const viewport of [DESKTOP_1800, PHONE_390]) {
    test(`holds with a one-line three-icon group in a foot block at ${viewport.width}`, async () => {
      const withGroup: ShellChromeSpec = { ...SPEC, footGroup: true }
      const p = await openFixture(withGroup, viewport)
      await expectShellInvariants(p.raw as ShellInvariantsPage, {
        states: ['expanded', 'collapsed'],
      })
    })
  }

  test('fails on a seeded 2 px footer inset', async () => {
    const p = await openFixture(SPEC, DESKTOP_1800)
    await p.raw.addStyleTag({
      content: '[data-slot="shell-rail-footer"]{padding-bottom:2px !important}',
    })
    let message = ''
    try {
      await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['expanded'] })
    } catch (error) {
      message = error instanceof Error ? error.message : String(error)
    }
    expect(message).toContain('bottom inset')
  })

  for (const viewport of [DESKTOP_1800, PHONE_390]) {
    test(`holds with a custom global action at ${viewport.width}, and a focused control keeps room for its ring`, async () => {
      const p = await openFixture({ ...SPEC, customAction: true }, viewport)
      await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['expanded'] })
      const control = p.raw.locator('[data-slot="shell-action"] button')
      await control.focus()
      const room = await control.evaluate((el) => {
        const action = el.closest('[data-slot="shell-action"]')
        if (action === null) return { left: 0, right: 0, top: 0, bottom: 0 }
        const box = el.getBoundingClientRect()
        const frame = action.getBoundingClientRect()
        return {
          left: box.left - frame.left,
          right: frame.right - box.right,
          top: box.top - frame.top,
          bottom: frame.bottom - box.bottom,
        }
      })
      for (const side of Object.values(room)) expect(side).toBeGreaterThanOrEqual(2)
    })
  }

  test('still fails on clipped content beside an icon hit area', async () => {
    const p = await openFixture({ ...SPEC, customAction: 'icon' }, PHONE_390)
    await p.raw.addStyleTag({
      content: '[data-slot="shell-action"]{width:12px !important}',
    })
    await expect(
      expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['expanded'] }),
    ).rejects.toThrow(/shell-action "↻" clipped/)
  })

  test("holds on a phone with the shell's own icon actions", async () => {
    const p = await openFixture({ ...SPEC, globals: 3 }, PHONE_390)
    await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['expanded'] })
  })

  // A chip is narrower than 44 px by its own box, so only the icon button reaches sideways too.
  for (const { kind, points } of [
    {
      kind: true,
      points: [
        [0, -21],
        [0, 21],
      ],
    },
    {
      kind: 'icon',
      points: [
        [0, -21],
        [0, 21],
        [-21, 0],
        [21, 0],
      ],
    },
  ] as const) {
    test(`a custom global action's touch reach is not clipped (${kind === true ? 'chip' : kind})`, async () => {
      const p = await openFixture({ ...SPEC, customAction: kind }, PHONE_390)
      await expectShellInvariants(p.raw as ShellInvariantsPage, { states: ['expanded'] })
      const missed = await p.raw
        .locator('[data-slot="shell-action"] button')
        .evaluate((el, offsets) => {
          const box = el.getBoundingClientRect()
          const x = box.left + box.width / 2
          const y = box.top + box.height / 2
          return offsets.filter(
            ([dx, dy]) => !el.contains(document.elementFromPoint(x + dx, y + dy)),
          )
        }, points)
      expect(missed).toEqual([])
    })
  }
})
