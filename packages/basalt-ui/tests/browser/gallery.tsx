/**
 * The story gallery the Vitest tier loads: one page, one story per fixture of its test files. A story imports
 * its own sheet, so a document carries only the CSS its original had. `page-bar-tabs` measures the built
 * playground and `shell-slots` is pure data, so neither is a story.
 */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { FixtureSpec } from '../layout/fixture/spec'

const root = document.getElementById('root')!

const STORIES: Record<string, (props: Record<string, unknown>) => Promise<void>> = {
  'ui-avatar': async () => {
    await import('../layout/fixture/ui-avatar.css')
    await import('../layout/fixture/ui-avatar-fixture')
  },
  'ui-badge': async () => {
    await import('../layout/fixture/ui-badge.css')
    await import('../layout/fixture/ui-badge-fixture')
  },
  'ui-bar': async () => {
    await import('../layout/fixture/ui-bar.css')
    await import('../layout/fixture/ui-bar-fixture')
  },
  'ui-base': async () => {
    await import('../layout/fixture/ui-base.css')
    await import('../layout/fixture/ui-base-fixture')
  },
  'ui-choice': async () => {
    await import('../layout/fixture/ui-choice.css')
    await import('../layout/fixture/ui-choice-fixture')
  },
  'ui-dialogs': async () => {
    await import('../layout/fixture/ui-dialogs.css')
    await import('../layout/fixture/ui-dialogs-fixture')
  },
  'ui-disclose': async () => {
    // The fixture's sheet ships without preflight. The layout tier's overflow check could not see the inputs it
    // left 2px too wide (a mobile viewport grows to fit them), so the story takes preflight's box model.
    const style = document.createElement('style')
    style.textContent = '@layer base { *, ::after, ::before { box-sizing: border-box } }'
    document.head.append(style)
    await import('../layout/fixture/ui-disclose-fixture')
  },
  'ui-form-parts': async () => {
    await import('../layout/fixture/ui-form-parts.css')
    await import('../layout/fixture/ui-form-parts-fixture')
  },
  'ui-groups': async () => {
    await import('../layout/fixture/ui-groups.css')
    await import('../layout/fixture/ui-groups-fixture')
  },
  'ui-inputs': async () => {
    await import('../layout/fixture/ui-inputs.css')
    await import('../layout/fixture/ui-inputs-fixture')
  },
  'ui-popups': async () => {
    await import('../layout/fixture/ui-popups.css')
    await import('../layout/fixture/ui-popups-fixture')
  },
  'ui-range': async () => {
    await import('../layout/fixture/ui-range.css')
    await import('../layout/fixture/ui-range-fixture')
  },
  'ui-select': async () => {
    await import('../layout/fixture/ui-select.css')
    await import('../layout/fixture/ui-select-fixture')
  },
  'ui-sheets': async () => {
    await import('../layout/fixture/ui-sheets.css')
    await import('../layout/fixture/ui-sheets-fixture')
  },
  'ui-status': async () => {
    await import('../layout/fixture/ui-status.css')
    await import('../layout/fixture/ui-status-fixture')
  },
  'static-tabs': async ({ script }) => {
    await import('../layout/fixture/static-tabs.css')
    if (script === true) {
      const { siteScript } = await import('../../src/static/site-script')
      const tag = document.createElement('script')
      tag.textContent = siteScript()
      document.head.append(tag)
    }
    const { Parts } = await import('../layout/fixture/static-tabs-parts')
    root.innerHTML = renderToString(createElement(Parts))
  },
  'option-list': async () => {
    await import('../layout/fixture/option-list.css')
    await import('../layout/fixture/option-list-fixture')
  },
  'ui-context-menu': async () => {
    await import('../layout/fixture/ui-context-menu.css')
    await import('../layout/fixture/ui-context-menu-fixture')
  },
  'ui-date': async () => {
    await import('../layout/fixture/ui-date.css')
    await import('../layout/fixture/ui-date-fixture')
  },
  'meter-links': async () => {
    const style = document.createElement('style')
    style.textContent = `[data-part] { display: block; width: 100px; height: 16px }
      [data-part] span, [data-part] a { display: block; width: 100%; height: 100% }`
    document.head.append(style)
    await import('../layout/meter-links-fixture')
  },
  'toast-shell': async ({ spec }) => {
    await import('../layout/fixture/v3/main')
    await window.basaltMountFixture(spec as FixtureSpec)
  },
  'remote-pad': async () => {
    await import('../layout/fixture/tailwind.css')
    const { RemotePad } = await import('../../src/ui/remote-pad')
    const dpad = {
      up: { key: 'up', label: 'Up' },
      left: { key: 'left', label: 'Left' },
      select: { key: 'select', label: 'Select' },
      right: { key: 'right', label: 'Right' },
      down: { key: 'down', label: 'Down' },
    }
    root.innerHTML = renderToString(
      createElement(RemotePad, { dpad, size: 'key', onKey: () => {}, 'aria-label': 'Remote' }),
    )
  },
  'kit-expr14-stat-card': async () => {
    await import('../layout/fixture/kit-expr14.css')
    await import('../../src/table/table.css')
    await import('../layout/fixture/kit-expr14-stat-card-fixture')
  },
}

const mount = async ({
  story,
  props = {},
}: {
  story: string
  props?: Record<string, unknown>
}): Promise<void> => {
  const render = STORIES[story]
  if (!render) throw new Error(`gallery: no story ${story}`)
  // The language and title each layout document declared.
  document.documentElement.lang = ['ui-bar', 'ui-range', 'ui-status'].includes(story) ? 'de' : 'en'
  document.title = story === 'ui-disclose' ? 'ui disclose' : story
  await render(props)
  await Promise.all([...document.fonts].map((face) => face.load()))
}

Object.assign(window, { mount, unmount: async () => {} })
