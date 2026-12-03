---
name: pseudoMessages
use when: 'a browser test must show clipped labels and untranslated literals before a real translation does'
never when: 'the app ships to a user: it is a test locale'
instead: [pseudoBasaltMessages]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# pseudoMessages

```ts
// The test page of a localised app: English, bracketed, accented and at least as long as German.
import { i18n } from '@lingui/core'
import { pseudoMessages } from 'basalt-ui/testing'
import { messages as en } from '#locales/en.po'
import { messages as de } from '#locales/de.po'
i18n.load('en', pseudoMessages(en, de))
i18n.activate('en')
```

## Signature

```ts
pseudoMessages<M extends object>(source: M, longest?: object): M
```
