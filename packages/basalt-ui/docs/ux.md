---
name: ux
use when: 'a browser test must prove focus returns, quick edits and failed writes end right, controls stay in reach at 320px or repeat visits do not grow the page'
never when: 'the test runs in jsdom or happy-dom, or measures the memory of a native WebView'
instead: [quality, expectShellInvariants]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# ux

```ts
// Behaviour checks a page passes or fails as a whole. Every function takes a Playwright `Page`.
import { ux } from 'basalt-ui/testing'
await page.goto('/projects')
await ux.focusReturns(page, { open: '[aria-haspopup="dialog"]' }) // open, Escape, focus is back
const writes = '**\/api/projects/*'
const name = page.getByLabel('Name')
const edit = async (value: string) => {
  await name.fill(value)
  await name.press('Enter') // never await the server here
}
const read = () => name.inputValue()
await ux.lastEditWins(page, { writes, edit, read }) // two quick edits: the second one is saved
await ux.failedWriteShown(page, { writes, edit, read }) // a 500 shows a message, the old value returns
await ux.reachableAt(page) // 320px: no sideways scroll, every control can be hit
// Counts DOM nodes, so it sees only what JavaScript leaves in the document. It does not see the
// memory a native WebView holds (WKWebView): measure that in the real app.
await ux.visitsDoNotGrow(page, {
  visit: async () => {
    await page.getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('link', { name: 'Projects' }).click()
  },
})
```

## Signature

```ts
ux: { focusReturns, lastEditWins, failedWriteShown, reachableAt, visitsDoNotGrow }
```
