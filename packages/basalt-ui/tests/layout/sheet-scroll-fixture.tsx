/**
 * The sheets of the `sheet-scroll` test, one per document query (`?case=`): a long body with a
 * control far down it, resting at its lowest point. `plain` is a consumer's own anatomy (a
 * `ScrollArea` and a footer), `panel` the shipped header, body and footer.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { ScrollArea } from '../../src/ui/scroll-area'
import { Sheet, SheetContent } from '../../src/ui/sheet'

const ROWS = (
  <div className="flex flex-col gap-2 p-4">
    {Array.from({ length: 40 }, (_, i) => (
      <button key={i} type="button" className="h-10 shrink-0" id={`row-${i}`}>
        Row {i}
      </button>
    ))}
  </div>
)

function Fixture(): ReactElement {
  const query = new URLSearchParams(window.location.search)
  const plain = query.get('case') === 'plain'
  return (
    <Sheet open snapPoints={['third', 'full']}>
      {plain ? (
        <SheetContent title="Rows" plain>
          <ScrollArea className="flex-1">{ROWS}</ScrollArea>
          <div className="shrink-0 p-4">Footer</div>
        </SheetContent>
      ) : (
        <SheetContent title="Rows" footer="Footer">
          {ROWS}
        </SheetContent>
      )}
    </Sheet>
  )
}

createRoot(document.getElementById('root')!).render(<Fixture />)
