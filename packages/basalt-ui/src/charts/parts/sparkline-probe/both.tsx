import { createRoot } from 'react-dom/client'
import { MiniBars } from '../../../core/spark/mini-bars'
import { Sparkline } from '../../../core/spark/sparkline'

const el = document.getElementById('root')
if (el) {
  createRoot(el).render(
    <>
      <Sparkline
        points={[3, 1, 4, 1, 5, 9, 2, 6]}
        sentence="probe"
        height={72}
        form="area"
        reference="mean"
        axisLabels={['a', 'b', 'c']}
      />
      <MiniBars
        points={[3, 1, 4, 1, 5, 9, 2, 6]}
        sentence="probe"
        height={72}
        axisLabels={['a', 'b', 'c']}
      />
    </>,
  )
}
