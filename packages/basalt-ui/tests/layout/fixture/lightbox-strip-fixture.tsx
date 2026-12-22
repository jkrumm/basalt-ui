/** The `lightbox-strip` fixture: a viewer on the middle of 10,000 pictures, open from the start. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Lightbox } from '../../../src/ui/lightbox'
import type { LightboxItem } from '../../../src/ui/lightbox'

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='
const ITEMS: LightboxItem[] = Array.from({ length: 10_000 }, (_, i) => ({
  src: PIXEL,
  alt: `Picture ${i + 1}`,
}))

function App() {
  const [at, setAt] = useState(5000)
  return (
    <Lightbox
      label="Gallery"
      items={ITEMS}
      open
      index={at}
      onIndexChange={setAt}
      onOpenChange={() => undefined}
    />
  )
}

createRoot(document.getElementById('root')!).render(<App />)
