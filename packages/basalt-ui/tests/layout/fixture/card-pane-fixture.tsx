/**
 * `Card pane` twice: beside a document in a `ResizablePanelGroup`, and stacked under one in a 390 px
 * column whose height is its content's. A plain `Card` gives the fill to compare with.
 */
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Card, CardBand } from '../../../src/ui/card'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '../../../src/ui/resizable'
import { ScrollArea } from '../../../src/ui/scroll-area'

function Comments({ id, count }: { id: string; count: number }): ReactElement {
  return (
    <Card flush pane data-testid={id} render={<aside aria-label={id} />}>
      <CardBand title="Comments" />
      <ScrollArea>
        {Array.from({ length: count }, (_, i) => (
          <p key={i} className="px-(--basalt-card-edge) py-3">
            Comment {i + 1}
          </p>
        ))}
      </ScrollArea>
    </Card>
  )
}

const App = (): ReactElement => (
  <>
    <div className="h-96">
      <ResizablePanelGroup>
        <ResizablePanel id="document">Document</ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="side" defaultSize="35%">
          <Comments id="beside" count={40} />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
    <div data-testid="column" className="flex w-96 flex-col">
      <div>Document</div>
      <Comments id="under" count={3} />
    </div>
    <Card data-testid="plain">Card</Card>
  </>
)

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {
    createRoot(document.getElementById('root')!).render(<App />)
  }
