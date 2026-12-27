import { expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Scatter } from './scatter'

test('a required label on a leader draws with no x zone or x reference line', () => {
  const data = Array.from({ length: 12 }, (_, i) => ({
    id: `point number ${i}`,
    x: 5 + (i % 3) * 0.02,
    y: 5 + (i % 4) * 0.02,
  }))
  const html = renderToString(
    <Scatter
      label="Crowded points"
      data={data}
      height={200}
      initialSize={{ width: 300, height: 200 }}
      x={{ value: (d) => d.x, domain: [0, 10] }}
      y={{ value: (d) => d.y, domain: [0, 10] }}
      name={(d) => d.id}
      required={() => true}
    />,
  )
  expect(html).toContain('label-leader-0')
})
