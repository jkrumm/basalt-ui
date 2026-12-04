import { createRoot } from 'react-dom/client'
import { Meter } from '../../src/ui/meter'

createRoot(document.getElementById('root')!).render(
  <Meter
    sentence="Open work"
    parts={[
      { label: 'Running', value: 3, tone: 'accent', href: '#running' },
      { label: 'Held', value: 2, tone: 'warn', href: '#held' },
    ]}
  />,
)
