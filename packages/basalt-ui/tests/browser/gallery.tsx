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
  'charts-axes': async () => {
    await import('../layout/fixture/charts-axes.css')
    await import('../layout/fixture/charts-axes-fixture')
  },
  'charts-band-edge': async () => {
    await import('../layout/fixture/charts-band-edge.css')
    await import('../layout/fixture/charts-band-edge-fixture')
  },
  'charts-bar-values': async () => {
    await import('../layout/fixture/charts-bar-values.css')
    await import('../layout/fixture/charts-bar-values-fixture')
  },
  'charts-canvas': async () => {
    await import('../layout/fixture/charts-canvas.css')
    await import('../../src/table/table.css')
    const { emitAccentsCss } = await import('../../src/tokens/emit')
    const accents = document.createElement('style')
    accents.textContent = emitAccentsCss({ version: 'layout', accents: ['violet'] })
    document.head.append(accents)
    await import('../layout/fixture/charts-canvas-fixture')
  },
  'charts-card': async () => {
    await import('../layout/fixture/charts-card.css')
    await import('../layout/fixture/charts-card-fixture')
  },
  'charts-chip-ticks': async () => {
    await import('../layout/fixture/kit-expr14.css')
    await import('../../src/table/table.css')
    await import('../layout/fixture/kit-expr14-chip-ticks-fixture')
  },
  'charts-click-focus': async () => {
    await import('../layout/fixture/charts-click-focus.css')
    await import('../layout/fixture/charts-click-focus-fixture')
  },
  'charts-contract': async () => {
    await import('../layout/fixture/charts-contract.css')
    await import('../layout/fixture/charts-contract-fixture')
  },
  'charts-expr10-labels': async () => {
    await import('../layout/fixture/charts-expr10-labels.css')
    await import('../layout/fixture/charts-expr10-labels-fixture')
  },
  'charts-expr11-labels': async () => {
    await import('../layout/fixture/charts-expr11-labels.css')
    await import('../layout/fixture/charts-expr11-labels-fixture')
  },
  'charts-expr11-readout': async () => {
    await import('../layout/fixture/charts-expr11-readout.css')
    await import('../layout/fixture/charts-expr11-readout-fixture')
  },
  'charts-expr19-stack-values': async () => {
    await import('../layout/fixture/charts-expr19-stack-values.css')
    await import('../layout/fixture/charts-expr19-stack-values-fixture')
  },
  'charts-expr4': async () => {
    await import('../layout/fixture/charts-expr4.css')
    await import('../layout/fixture/charts-expr4-fixture')
  },
  'charts-expr6-contract': async () => {
    await import('../layout/fixture/charts-expr6-contract.css')
    await import('../../src/table/table.css')
    await import('../layout/fixture/charts-expr6-contract-fixture')
  },
  'charts-expr7-contract': async () => {
    await import('../layout/fixture/charts-expr7-contract.css')
    await import('../layout/fixture/charts-expr7-contract-fixture')
  },
  'charts-gallery': async () => {
    await import('../layout/fixture/charts-gallery.css')
    await import('../layout/fixture/charts-gallery-fixture')
  },
  'charts-interval-track-expr11': async () => {
    await import('../layout/fixture/charts-interval-track.css')
    await import('../layout/fixture/charts-interval-track-expr11-fixture')
  },
  'charts-interval-track': async () => {
    await import('../layout/fixture/charts-interval-track.css')
    await import('../layout/fixture/charts-interval-track-fixture')
  },
  'charts-kinds': async () => {
    await import('../layout/fixture/charts-kinds.css')
    await import('../layout/fixture/charts-kinds-fixture')
  },
  'charts-kit-fixes': async () => {
    await import('../layout/fixture/charts-kit-fixes.css')
    await import('../layout/fixture/charts-kit-fixes-fixture')
  },
  'charts-labels': async () => {
    await import('../layout/fixture/charts-labels.css')
    await import('../layout/fixture/charts-labels-fixture')
  },
  'charts-owner2-rerun': async () => {
    await import('../layout/fixture/charts-owner2-rerun.css')
    await import('../layout/fixture/charts-owner2-rerun-fixture')
  },
  'charts-seam-track': async () => {
    await import('../layout/fixture/charts-seam-track.css')
    await import('../layout/fixture/charts-seam-track-fixture')
  },
  'charts-server-picture': async () => {
    const style = document.createElement('style')
    style.textContent = 'body { margin: 0 }'
    document.head.append(style)
    await import('../layout/fixture/charts-server-picture-fixture')
  },
  'charts-sparkline': async () => {
    await import('../layout/fixture/charts-sparkline.css')
    await import('../layout/fixture/charts-sparkline-fixture')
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
