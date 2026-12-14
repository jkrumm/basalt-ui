import type { ReactElement } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { Bars } from '../../../src/charts/parts/bars'

/** The box widths: a wide card, the server's own 640 and a phone. */
const BOXES = { wide: 1150, drawn: 640, phone: 340 } as const

const data = [1, 2, 3, 4].map((n) => ({ day: `D${n}`, v: n * 10 }))
const color = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }

function Parts(): ReactElement {
  return (
    <>
      {Object.entries(BOXES).map(([id, width]) => (
        <div key={id} data-testid={id} style={{ width }}>
          <Bars
            label={id}
            data={data}
            x={{ value: (d) => d.day }}
            height={220}
            series={[{ mark: 'bar', key: 'v', label: 'V', color, y: (d) => d.v }]}
          />
        </div>
      ))}
    </>
  )
}

// `renderToString` reads the server snapshots, so this is the markup a page ships.
const root = document.getElementById('root')!
root.innerHTML = renderToString(<Parts />)

Object.assign(window, { hydrate: () => hydrateRoot(root, <Parts />) })
