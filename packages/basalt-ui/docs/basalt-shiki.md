---
name: basaltShiki
use when: 'an Astro site highlights fenced code with Astro''s own Shiki and renders it in basalt''s prose'
never when: 'the code is not a fence Astro highlights, such as a string a page or an island holds (use `CodeBlock`)'
instead: [CodeBlock]
subpath: basalt-ui/astro
peers: ['@astrojs/react', '@resvg/resvg-js', '@tailwindcss/vite', astro, pagefind, satori, tailwindcss]
slots: []
---

# basaltShiki

Astro's `markdown.shikiConfig` for basalt: a light and a dark theme, both written as custom
properties, so the page's scheme decides which one a block shows with no script and no repaint. Its
transformers mark highlighted and diff lines and write a fence's title and kind on the `pre`.

## Signature

```ts
basaltShiki: { themes: { light, dark }, defaultColor, wrap, transformers }
```

## Example

```tsx
import { basaltShiki } from 'basalt-ui/astro'
export default defineConfig({ markdown: { shikiConfig: basaltShiki } })
```
