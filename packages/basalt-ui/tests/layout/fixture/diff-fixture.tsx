/**
 * `DiffView` in a page: `#samples` shows a change (with long lines, a folded stretch and a word-level
 * edit), a binary and a renamed file; `#big` mounts 5,000 changed lines on a button, for the
 * long-task budget.
 */
import { StrictMode, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { DiffView } from '../../../src/diff'
import { BINARY, RENAME, bigPatch } from '../../../src/diff/fixtures.test-support'

const LONG = 'a sentence that runs far past the width of a phone and of a narrow column, '.repeat(3)

export const SAMPLE = `diff --git a/src/orders/total.ts b/src/orders/total.ts
index 1111111..2222222 100644
--- a/src/orders/total.ts
+++ b/src/orders/total.ts
@@ -1,4 +1,4 @@
 import type { Order } from './order'
 // Returns the total of an order, in cents
-export function total(order: Order): number {
-  return order.lines.reduce((sum, line) => sum + line.price, 0)
+export function total(order: Order, rate: number = 1): number {
+  return order.lines.reduce((sum, line) => sum + line.price * line.count, 0) * rate
 }
@@ -40,3 +40,4 @@ export function total(order: Order): number {
 const label = 'total'
-const note = '${LONG}'
+const note = '${LONG}edited'
+const flag = true
 export default label
`

function Big(): ReactElement {
  const [shown, setShown] = useState(false)
  return (
    <>
      <button type="button" id="show" onClick={() => setShown(true)}>
        Show
      </button>
      {shown && <DiffView patch={bigPatch(2500)} layout="split" />}
    </>
  )
}

function App(): ReactElement {
  if (location.hash === '#big') return <Big />
  return (
    <div className="flex flex-col gap-4 p-4">
      <DiffView patch={SAMPLE} layout="split" />
      <DiffView patch={SAMPLE} wrap={false} />
      <DiffView patch={BINARY} />
      <DiffView patch={RENAME} />
    </div>
  )
}

// the harness is told the document is mounted by a no-op
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
