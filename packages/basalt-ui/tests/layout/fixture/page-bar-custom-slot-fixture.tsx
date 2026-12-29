/**
 * The `page-bar-custom-slot` fixture: a shell-less `PageBar` whose custom tabs slot holds a bare
 * `Button`, with no tab list, in a container as the shell gives it, so the phone tier applies.
 */
import { createRoot } from 'react-dom/client'
import { PageBar } from '../../../src/page/page-bar'
import { Button } from '../../../src/ui/button'

document.body.classList.add('bg-background')
createRoot(document.getElementById('root')!).render(
  <main className="@container p-4 text-foreground">
    <PageBar
      title="Mail"
      tabs={{ kind: 'controls-slot', count: 1, render: () => <Button>Inbox</Button> }}
    />
  </main>,
)
