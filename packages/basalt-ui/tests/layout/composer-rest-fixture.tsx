/**
 * The states of a collapsing `Composer`, one per `?state` of the hash: resting, running, under a
 * waiting line, with files. The layout test opens and types into the resting one.
 */
import { StrictMode, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Composer } from 'basalt-ui/ai'

const MODELS = [
  { value: 'haiku', label: 'Haiku', description: 'Quick answers, small upkeep' },
  { value: 'sonnet', label: 'Sonnet', description: 'Most changes, clear orders' },
  { value: 'opus', label: 'Opus', description: 'Plans, hard causes, long talks' },
]
const EFFORTS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]
const PRODUCTS = [
  { value: 'argo', label: 'Argo' },
  { value: 'several', label: 'Several products' },
]

function Box({ state }: { state: 'rest' | 'running' | 'waiting' | 'files' }): ReactElement {
  const [product, setProduct] = useState<string | null>('argo')
  return (
    <Composer
      aria-label={state === 'rest' ? 'Message' : state}
      placeholder="Ask, or say what you want"
      collapse
      status={state === 'running' ? 'streaming' : 'ready'}
      {...(state === 'waiting' && {
        waiting: {
          label: 'Waits for 2 builds, 14 min',
          action: { label: 'Stop waiting', onSelect: () => undefined },
        },
      })}
      {...(state === 'files' && {
        files: {
          value: [{ id: '1', name: 'receipt.png' }],
          onFiles: () => undefined,
          onRemove: () => undefined,
        },
      })}
      add={[{ id: 'order', label: 'An order', onSelect: () => undefined }]}
      pickers={[
        {
          'aria-label': 'Product',
          prefix: 'For',
          options: PRODUCTS,
          value: product,
          onValueChange: setProduct,
        },
      ]}
      model={{
        'aria-label': 'Model',
        options: MODELS,
        defaultValue: 'opus',
        proposed: { value: 'opus', label: 'proposed' },
        note: 'From your next message on',
        effort: { label: 'How long it thinks', options: EFFORTS, defaultValue: 'medium' },
      }}
      onSend={() => undefined}
    />
  )
}

/** A button over the resting box, as "Stop answering" is: it counts the taps that reach it. */
function Tally(): ReactElement {
  const [taps, setTaps] = useState(0)
  return (
    <button type="button" data-testid="above" onClick={() => setTaps((n) => n + 1)}>
      Tapped {taps}
    </button>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex h-dvh flex-col justify-end gap-4 bg-background p-3 text-foreground">
      <button type="button" data-testid="elsewhere">
        Elsewhere
      </button>
      <Box state="running" />
      <Box state="waiting" />
      <Box state="files" />
      <Tally />
      <Box state="rest" />
    </div>
  </StrictMode>,
)
