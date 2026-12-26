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

const PHOTOS: LightboxItem[] = Array.from({ length: 200 }, (_, i) => ({
  src: PIXEL,
  alt: `Picture ${i + 1}`,
  ratio: i < 100 ? 0.75 : 1.5,
}))

function App() {
  const [at, setAt] = useState(5000)
  const [photo, setPhoto] = useState(0)
  // `<html data-viewer="stage">`: the fixed black photo viewer over mixed portrait and landscape.
  if (document.documentElement.dataset['viewer'] === 'stage') {
    return (
      <Lightbox
        label="Gallery"
        labelHidden
        variant="stage"
        arrows="fine"
        arrowsAtEnds="hidden"
        thumbShape="ratio"
        thumbSize="sm"
        items={PHOTOS}
        open
        index={photo}
        onIndexChange={setPhoto}
        onOpenChange={() => undefined}
      />
    )
  }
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
