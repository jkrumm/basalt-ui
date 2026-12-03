---
name: pseudoBasaltMessages
use when: 'a test page runs in the pseudo-locale and shows the package''s own buttons, headings or empty states'
never when: 'the page runs in a real language: pass that language pack instead'
instead: [pseudoMessages]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# pseudoBasaltMessages

```tsx
// In the same test page: the package's own labels, so they do not read as untranslated literals.
import { BasaltProvider } from 'basalt-ui'
import { pseudoBasaltMessages } from 'basalt-ui/testing'
const root = (
  <BasaltProvider messages={pseudoBasaltMessages()}>
    <App />
  </BasaltProvider>
)
```

## Signature

```ts
pseudoBasaltMessages(): BasaltMessages
```

`BasaltMessages` import from `basalt-ui`: `import type { BasaltMessages } from 'basalt-ui'`.
