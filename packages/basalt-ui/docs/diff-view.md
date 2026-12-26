---
name: DiffView
use when: 'the change of a file is read: a commit, a pull request, an agent''s edit'
never when: 'a block of source is shown with no before and after (use CodeBlock)'
instead: [CodeBlock]
subpath: basalt-ui/diff
peers: []
slots: [diff-view]
---

# DiffView

The changes of one file, from its unified diff: old and new line numbers, the changed words marked,
unchanged stretches folded, `+` and `-` beside the color. One column below 840 px of its own
width. A binary, empty, over-200-KB or only-renamed file says so in one line. The renderer loads
when a diff is first shown; on the server and until then the patch stands as text.

## Signature

```ts
DiffView({ patch, layout, wrap, className, }: DiffViewProps): ReactElement
  patch: string  // The unified diff of one file, as `git diff` prints it
  layout?: "unified" | "split"  // `split` puts old and new side by side, in a view at least 840 px wide
  wrap?: boolean  // Long lines wrap, or with `false` scroll inside the view
  className?: string
```

`DiffViewProps` import from `basalt-ui/diff`: `import type { DiffViewProps } from 'basalt-ui/diff'`.

## Example

```tsx
<DiffView patch={file.patch} layout="split" />
```
