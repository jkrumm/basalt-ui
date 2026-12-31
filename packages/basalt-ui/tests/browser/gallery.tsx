/**
 * The story gallery the Vitest tier loads: one page, one story per fixture of its test files. A story imports
 * its own sheet, so a document carries only the CSS its original had. `page-bar-tabs` measures the built
 * playground and `shell-slots` is pure data, so neither is a story.
 */
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { FixtureSpec } from '../layout/fixture/spec'

const root = document.getElementById('root')!

/** A kit page as its layout document was built: the Tailwind entry, the table tier sheet, then the fixture. */
const tiered =
  (sheet: () => Promise<unknown>, fixture: () => Promise<unknown>) => async (): Promise<void> => {
    await sheet()
    await import('../../src/table/table.css')
    await fixture()
  }

const STORIES: Record<string, (props: Record<string, unknown>) => Promise<void>> = {
  'page-bar-late-counts': async () => {
    await import('../layout/fixture/page-bar-late-counts.css')
    await import('../layout/fixture/page-bar-late-counts-fixture')
  },
  'page-bar-custom-slot': async () => {
    await import('../layout/fixture/page-bar-late-counts.css')
    await import('../layout/fixture/page-bar-custom-slot-fixture')
  },
  'ui-avatar': async () => {
    await import('../layout/fixture/ui-avatar.css')
    await import('../layout/fixture/ui-avatar-fixture')
  },
  'ui-photo': async () => {
    await import('../layout/fixture/ui-photo.css')
    await import('../layout/fixture/ui-photo-fixture')
  },
  'photo-grid': async () => {
    await import('../layout/fixture/photo-grid.css')
    await import('../layout/fixture/photo-grid-fixture')
  },
  'photo-stage': async () => {
    await import('../layout/fixture/photo-stage.css')
    await import('../layout/fixture/photo-stage-fixture')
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
  'charts-area-fill': async () => {
    await import('../layout/fixture/charts-area-fill.css')
    await import('../layout/fixture/charts-area-fill-fixture')
  },
  'charts-edge-tooltip': async () => {
    await import('../layout/fixture/charts-band-edge.css')
    await import('../layout/fixture/charts-edge-tooltip-fixture')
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
  'charts-pinned-tooltip': async () => {
    await import('../layout/fixture/charts-pinned-tooltip.css')
    await import('../layout/fixture/charts-pinned-tooltip-fixture')
  },
  'charts-range': async () => {
    await import('../layout/fixture/charts-range.css')
    await import('../layout/fixture/charts-range-fixture')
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
  'charts-morph': async () => {
    await import('../layout/fixture/charts-morph.css')
    await import('../layout/fixture/charts-morph-fixture')
  },
  'charts-treemap': async () => {
    await import('../layout/fixture/charts-treemap.css')
    await import('../layout/fixture/charts-treemap-fixture')
  },
  'charts-sankey': async () => {
    await import('../layout/fixture/charts-sankey.css')
    await import('../layout/fixture/charts-sankey-fixture')
  },
  'charts-scatter': async () => {
    await import('../layout/fixture/charts-scatter.css')
    await import('../layout/fixture/charts-scatter-fixture')
  },
  'charts-gauge': async () => {
    await import('../layout/fixture/charts-gauge.css')
    await import('../layout/fixture/charts-gauge-fixture')
  },
  'charts-waffle': async () => {
    await import('../layout/fixture/charts-waffle.css')
    await import('../layout/fixture/charts-waffle-fixture')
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
  'cards-exemplar': async () => {
    // The layout tier mounted this on the precompiled sheet, which has no preflight, and a one-line reset of its own.
    await import('../layout/fixture/tailwind-layers.css')
    await import('../layout/fixture/tailwind.generated.css')
    const reset = document.createElement('style')
    reset.textContent = '*,::before,::after{box-sizing:border-box}body{margin:0}'
    document.head.append(reset)
    document.documentElement.dataset['theme'] =
      new URLSearchParams(window.location.search).get('scheme') ?? 'dark'
    const { CardsExemplarFixture } = await import('../layout/fixture/cards-exemplar-fixture')
    createRoot(root).render(createElement(CardsExemplarFixture))
  },
  'cards-group': async () => {
    await import('../layout/fixture/cards-group.css')
    await import('../layout/fixture/cards-group-fixture')
  },
  'cards-kanban': async () => {
    await import('../layout/fixture/cards-kanban.css')
    await import('../layout/fixture/cards-kanban-fixture')
  },
  'kanban-hit-floor': async () => {
    await import('../layout/fixture/kanban-hit-floor.css')
    await import('../layout/fixture/kanban-hit-floor-fixture')
  },
  'document-tabs': async () => {
    await import('../layout/fixture/document-tabs.css')
    await import('../layout/fixture/document-tabs-fixture')
  },
  'cards-lists': async () => {
    await import('../layout/fixture/cards-lists.css')
    await import('../layout/fixture/cards-lists-fixture')
  },
  'cards-schedule': async () => {
    await import('../layout/fixture/cards-schedule.css')
    await import('../layout/fixture/cards-schedule-fixture')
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
  'meter-legend': async () => {
    await import('../layout/fixture/tailwind.css')
    const { Meter } = await import('../../src/ui/meter')
    // Narrow enough that the two linked entries wrap onto two rows.
    const parts = [
      { label: 'Others', value: 3, tone: 'accent', href: '#others' },
      { label: 'Not said', value: 1, tone: 'warn', href: '#not-said' },
    ] as const
    createRoot(root).render(
      createElement(
        'div',
        { style: { padding: 24, display: 'grid', gap: 48 } },
        createElement(Meter, { sentence: 'One row', parts, legend: true }),
        createElement(
          'div',
          { style: { width: 80 } },
          createElement(Meter, { sentence: 'Two rows', parts, legend: true }),
        ),
      ),
    )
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
  'kit-c14-columns': tiered(
    () => import('../layout/fixture/kit-c14.css'),
    () => import('../layout/fixture/kit-c14-columns-fixture'),
  ),
  'kit-c14-panes': tiered(
    () => import('../layout/fixture/kit-c14.css'),
    () => import('../layout/fixture/kit-c14-panes-fixture'),
  ),
  'kit-c14-row': tiered(
    () => import('../layout/fixture/kit-c14.css'),
    () => import('../layout/fixture/kit-c14-row-fixture'),
  ),
  'kit-expr12-focus': tiered(
    () => import('../layout/fixture/kit-expr12.css'),
    () => import('../layout/fixture/kit-expr12-focus-fixture'),
  ),
  'kit-expr12-frame': tiered(
    () => import('../layout/fixture/kit-expr12.css'),
    () => import('../layout/fixture/kit-expr12-frame-fixture'),
  ),
  'kit-expr12-panel': tiered(
    () => import('../layout/fixture/kit-expr12.css'),
    () => import('../layout/fixture/kit-expr12-panel-fixture'),
  ),
  'kit-expr12-rules': tiered(
    () => import('../layout/fixture/kit-expr12.css'),
    () => import('../layout/fixture/kit-expr12-rules-fixture'),
  ),
  'kit-expr13-captions': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-captions-fixture'),
  ),
  'kit-expr13-carets': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-carets-fixture'),
  ),
  'kit-expr13-endlabels': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-endlabels-fixture'),
  ),
  'kit-expr13-gap': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-gap-fixture'),
  ),
  'kit-expr13-half-table': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-half-table-fixture'),
  ),
  'kit-expr13-heatmap': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-heatmap-fixture'),
  ),
  'kit-expr13-hold': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-hold-fixture'),
  ),
  'kit-expr13-interval-legend': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-interval-legend-fixture'),
  ),
  'kit-expr13-panel': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-panel-fixture'),
  ),
  'kit-expr13-phone': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-phone-fixture'),
  ),
  'kit-expr13-real': tiered(
    () => import('../layout/fixture/kit-expr13.css'),
    () => import('../layout/fixture/kit-expr13-real-fixture'),
  ),
  'kit-expr14-focus-phone': tiered(
    () => import('../layout/fixture/kit-expr14.css'),
    () => import('../layout/fixture/kit-expr14-focus-phone-fixture'),
  ),
  'kit-expr14-panel': tiered(
    () => import('../layout/fixture/kit-expr14.css'),
    () => import('../layout/fixture/kit-expr14-panel-fixture'),
  ),
  'kit-expr14-phone': tiered(
    () => import('../layout/fixture/kit-expr14.css'),
    () => import('../layout/fixture/kit-expr14-phone-fixture'),
  ),
  'kit-expr15-chart': tiered(
    () => import('../layout/fixture/kit-expr15.css'),
    () => import('../layout/fixture/kit-expr15-chart-fixture'),
  ),
  'kit-expr15-empty': tiered(
    () => import('../layout/fixture/kit-expr15.css'),
    () => import('../layout/fixture/kit-expr15-empty-fixture'),
  ),
  'kit-expr15-fillshrink': tiered(
    () => import('../layout/fixture/kit-expr15.css'),
    () => import('../layout/fixture/kit-expr15-fillshrink-fixture'),
  ),
  'kit-expr15-labels': tiered(
    () => import('../layout/fixture/kit-expr15.css'),
    () => import('../layout/fixture/kit-expr15-labels-fixture'),
  ),
  'kit-expr15-stretch': tiered(
    () => import('../layout/fixture/kit-expr15.css'),
    () => import('../layout/fixture/kit-expr15-stretch-fixture'),
  ),
  'kit-expr16f-dim': tiered(
    () => import('../layout/fixture/kit-expr16f.css'),
    () => import('../layout/fixture/kit-expr16f-dim-fixture'),
  ),
  'kit-expr16f-keys': tiered(
    () => import('../layout/fixture/kit-expr16f.css'),
    () => import('../layout/fixture/kit-expr16f-keys-fixture'),
  ),
  'kit-expr16f-run': tiered(
    () => import('../layout/fixture/kit-expr16f.css'),
    () => import('../layout/fixture/kit-expr16f-run-fixture'),
  ),
  'kit-expr16l-ends': tiered(
    () => import('../layout/fixture/kit-expr16l.css'),
    () => import('../layout/fixture/kit-expr16l-ends-fixture'),
  ),
  'kit-expr16l-labels': tiered(
    () => import('../layout/fixture/kit-expr16l.css'),
    () => import('../layout/fixture/kit-expr16l-labels-fixture'),
  ),
  'kit-expr17-ids': tiered(
    () => import('../layout/fixture/kit-expr17.css'),
    () => import('../layout/fixture/kit-expr17-ids-fixture'),
  ),
  'kit-expr17-panel': tiered(
    () => import('../layout/fixture/kit-expr17.css'),
    () => import('../layout/fixture/kit-expr17-panel-fixture'),
  ),
  'kit-expr17-panes': tiered(
    () => import('../layout/fixture/kit-expr17.css'),
    () => import('../layout/fixture/kit-expr17-panes-fixture'),
  ),
  'kit-expr18-columns': tiered(
    () => import('../layout/fixture/kit-expr18.css'),
    () => import('../layout/fixture/kit-expr18-columns-fixture'),
  ),
  'kit-expr18-empty': tiered(
    () => import('../layout/fixture/kit-expr18.css'),
    () => import('../layout/fixture/kit-expr18-empty-fixture'),
  ),
  'kit-expr18-focus': tiered(
    () => import('../layout/fixture/kit-expr18.css'),
    () => import('../layout/fixture/kit-expr18-focus-fixture'),
  ),
  'kit-expr18-labels': tiered(
    () => import('../layout/fixture/kit-expr18.css'),
    () => import('../layout/fixture/kit-expr18-labels-fixture'),
  ),
  'kit-expr18-meters': tiered(
    () => import('../layout/fixture/kit-expr18.css'),
    () => import('../layout/fixture/kit-expr18-meters-fixture'),
  ),
  'kit-expr18-stretch': tiered(
    () => import('../layout/fixture/kit-expr18.css'),
    () => import('../layout/fixture/kit-expr18-stretch-fixture'),
  ),
  'kit-expr19-captions': tiered(
    () => import('../layout/fixture/kit-expr19.css'),
    () => import('../layout/fixture/kit-expr19-captions-fixture'),
  ),
  'kit-expr19-columns': tiered(
    () => import('../layout/fixture/kit-expr19.css'),
    () => import('../layout/fixture/kit-expr19-columns-fixture'),
  ),
  'kit-expr19-fillloop': tiered(
    () => import('../layout/fixture/kit-expr19.css'),
    () => import('../layout/fixture/kit-expr19-fillloop-fixture'),
  ),
  'kit-expr19-gaps': tiered(
    () => import('../layout/fixture/kit-expr19.css'),
    () => import('../layout/fixture/kit-expr19-gaps-fixture'),
  ),
  'kit-expr19-reading': tiered(
    () => import('../layout/fixture/kit-expr19.css'),
    () => import('../layout/fixture/kit-expr19-reading-fixture'),
  ),
  'kit-expr19-stretch': tiered(
    () => import('../layout/fixture/kit-expr19.css'),
    () => import('../layout/fixture/kit-expr19-stretch-fixture'),
  ),
  'kit-marks': tiered(
    () => import('../layout/kit-marks.css'),
    // @ts-expect-error a .jsx fixture has no declaration
    () => import('../layout/kit-marks-fixture'),
  ),
  'kit-projects': tiered(
    () => import('../layout/kit-projects.css'),
    // @ts-expect-error a .jsx fixture has no declaration
    () => import('../layout/kit-projects-fixture'),
  ),
  'kit-n352-table': tiered(
    () => import('../layout/fixture/kit-n352.css'),
    () => import('../layout/fixture/kit-n352-table-fixture'),
  ),
  'kit-parts-inline': tiered(
    () => import('../layout/fixture/kit-parts.css'),
    () => import('../layout/fixture/kit-parts-inline-fixture'),
  ),
  'kit-plan-table': tiered(
    () => import('../layout/fixture/kit-plan.css'),
    () => import('../layout/fixture/kit-plan-table-fixture'),
  ),
  'kit-work-console': tiered(
    () => import('../layout/fixture/kit-work.css'),
    () => import('../layout/fixture/kit-work-console-fixture'),
  ),
  'kit-expr16-cards-text': tiered(
    () => import('../layout/fixture/kit-expr16-cards.css'),
    () => import('../layout/fixture/kit-expr16-cards-text-fixture'),
  ),
  'kit-expr16-cards-stretch': tiered(
    () => import('../layout/fixture/kit-expr16-cards.css'),
    () => import('../layout/fixture/kit-expr16-cards-stretch-fixture'),
  ),
  'kit-expr16-cards-phone': tiered(
    () => import('../layout/fixture/kit-expr16-cards.css'),
    () => import('../layout/fixture/kit-expr16-cards-phone-fixture'),
  ),
  'kit-expr16-cards-delta': tiered(
    () => import('../layout/fixture/kit-expr16-cards.css'),
    () => import('../layout/fixture/kit-expr16-cards-delta-fixture'),
  ),
  'kit-expr16t-columns': tiered(
    () => import('../layout/fixture/kit-expr16t.css'),
    () => import('../layout/fixture/kit-expr16t-columns-fixture'),
  ),
  'kit-expr16t-long': tiered(
    () => import('../layout/fixture/kit-expr16t.css'),
    () => import('../layout/fixture/kit-expr16t-long-fixture'),
  ),
  'kit-expr16h-heatmap': tiered(
    () => import('../layout/fixture/kit-expr16h.css'),
    () => import('../layout/fixture/kit-expr16h-heatmap-fixture'),
  ),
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
  if (typeof props['search'] === 'string') history.replaceState(null, '', props['search'])
  await render(props)
  await Promise.all([...document.fonts].map((face) => face.load()))
}

Object.assign(window, { mount, unmount: async () => {} })
