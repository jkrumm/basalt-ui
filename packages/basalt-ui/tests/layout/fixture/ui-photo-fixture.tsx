/**
 * The `ui-photo` fixture: a loaded picture beside a missing and a failing one in the same box, a
 * picture with `fallback="none"` that is missing, and one whose src changes from a missing file to a
 * real one on a button press. Below them, `fit="natural"` pictures in running text: a small one, one
 * wider than the page and two that fail. No shell and no provider. Probes carry a `data-testid`.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Photo } from '../../../src/ui/photo'

const PICTURE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='60'><rect width='40' height='60' fill='gray'/></svg>"

const WIDE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='2000' height='200'><rect width='2000' height='200' fill='gray'/></svg>"

function Fixture() {
  const [src, setSrc] = useState<string | undefined>('/missing-photo.png')
  return (
    <main className="flex flex-col gap-4 bg-surface p-4 text-sm text-foreground">
      <div className="flex items-start gap-3">
        <div data-testid="plain" className="w-24">
          <Photo src={PICTURE} alt="" className="aspect-2/3 w-full" />
        </div>
        <div data-testid="missing" className="w-24">
          <Photo src={undefined} alt="" className="aspect-2/3 w-full" />
        </div>
        <div data-testid="broken" className="w-24">
          <Photo src="/missing-photo.png" alt="" className="aspect-2/3 w-full" />
        </div>
        <div data-testid="none" className="w-24">
          <Photo
            src="/missing-photo.png"
            alt="Cover"
            fallback="none"
            className="aspect-2/3 w-full"
          />
        </div>
        <div data-testid="retry" className="w-24">
          <Photo src={src} alt="Retry cover" className="aspect-2/3 w-full" />
        </div>
      </div>
      <p data-testid="natural-small">
        Before <Photo fit="natural" src={PICTURE} alt="" /> after
      </p>
      <p data-testid="natural-wide">
        <Photo fit="natural" src={WIDE} alt="Wide screenshot" />
      </p>
      <p data-testid="natural-broken">
        Before{' '}
        <Photo
          fit="natural"
          src="/missing-photo.png"
          alt="Shot"
          fallback={<a href="#shot">Shot</a>}
        />{' '}
        after
      </p>
      <p data-testid="natural-alt">
        <Photo fit="natural" src="/missing-photo.png" alt="A missing screenshot" />
      </p>
      <button type="button" className="self-start" onClick={() => setSrc(PICTURE)}>
        Use picture
      </button>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(<Fixture />)
