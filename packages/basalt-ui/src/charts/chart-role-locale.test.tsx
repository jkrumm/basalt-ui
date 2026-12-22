/**
 * The engine's chart root names its role in English. The app's words replace it: the server picture (the
 * static HTML a page ships in another language), and the client draw, motion included.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { BasaltProvider } from '../core/provider'
import { es } from '../messages/es'
import { fr } from '../messages/fr'
import type { Series } from './contract'
import { Bars } from './parts/bars'

afterEach(cleanup)

const COLOR = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
type Row = { k: string; a: number }
const DATA: readonly Row[] = [
  { k: 'one', a: 3 },
  { k: 'two', a: 7 },
]
const SERIES = [
  { mark: 'bar', key: 'a', label: 'A', color: COLOR, y: (d: Row) => d.a },
] as const satisfies readonly Series<Row>[]

const bars = (
  <Bars<Row> label="Votos" data={DATA} x={{ value: (d) => d.k }} layout="grouped" series={SERIES} />
)

describe('the chart role description', () => {
  test('the server picture carries the pack’s word, not the English one', () => {
    const html = renderToString(
      <BasaltProvider locale="es-ES" messages={es}>
        {bars}
      </BasaltProvider>,
    )
    expect(html).toContain('aria-roledescription="gráfico"')
    expect(html).not.toContain('aria-roledescription="chart"')
  })

  test('the client draw carries the pack’s word', async () => {
    const { container } = render(
      <BasaltProvider locale="es-ES" messages={es}>
        {bars}
      </BasaltProvider>,
    )
    await waitFor(() => {
      expect(container.querySelector('svg.ts-chart')).not.toBeNull()
    })
    const roots = [...container.querySelectorAll('[aria-roledescription]')].map((el) =>
      el.getAttribute('aria-roledescription'),
    )
    expect(roots).not.toContain('chart')
    expect(roots).toContain('gráfico')
  })

  test('the English pack keeps the English word', () => {
    const html = renderToString(bars)
    expect(html).toContain('aria-roledescription="chart"')
  })

  test('a pack switch at run time relabels the drawn root', async () => {
    const { container, rerender } = render(
      <BasaltProvider locale="es-ES" messages={es}>
        {bars}
      </BasaltProvider>,
    )
    await waitFor(() => {
      expect(container.querySelector('.ts-chart')?.getAttribute('aria-roledescription')).toBe(
        'gráfico',
      )
    })
    rerender(
      <BasaltProvider locale="fr-FR" messages={fr}>
        {bars}
      </BasaltProvider>,
    )
    await waitFor(() => {
      expect(container.querySelector('.ts-chart')?.getAttribute('aria-roledescription')).toBe(
        fr['mark.chartRole'],
      )
    })
  })
})
