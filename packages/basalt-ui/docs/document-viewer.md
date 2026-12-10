---
name: DocumentViewer
use when: 'a PDF or a scanned page is read beside other content, with a page number, a jump and a zoom'
never when: 'several pictures open full screen from a grid (use `Lightbox`) or the text is written in the page (use `Prose`)'
instead: [Lightbox, Prose]
subpath: basalt-ui/content
peers: []
slots: [document-viewer, document-viewer-bar, document-viewer-page]
---

# DocumentViewer

A PDF or a picture read in the page: a bar with previous, next, a page number to type and zoom,
over pages that scroll inside the height the parent gives the viewer. Zoom 100 % is fit to width.
The current page follows the scroll. pdf.js is loaded on first use, so a page that shows no PDF
pays nothing for it; the app serves its worker and asset folders and passes their URLs
(`workerSrc`, `assetsUrl`), with `pdfjs-dist` in its own dependencies for the import. A PDF is
drawn as pictures of its pages: no text selection or search.

## Signature

```ts
DocumentViewer(props: DocumentViewerProps): ReactElement
  blob: Blob  // The file: `application/pdf` or `image/*`, told by its `type`
  title: string  // What the file is: the name of the viewer's pages
  workerSrc?: string  // The URL of `pdfjs-dist/legacy/build/pdf.worker.min.mjs`, the app's bundler import (`?url` under Vite)
  assetsUrl?: string  // The URL, ending in `/`, that serves the `wasm/`, `cmaps/`, `standard_fonts/` and `iccs/` folders of `pdfjs-dist`
  page?: number  // The page shown, from 1
  onPageChange?: (page: number) => void  // The reader moved to a page, by the bar or by scrolling
  className?: string  // Layout only
```

`DocumentViewerProps` import from `basalt-ui/content`: `import type { DocumentViewerProps } from 'basalt-ui/content'`.

## Example

```tsx
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

<DocumentViewer blob={file} title="Invoice 12" workerSrc={workerSrc} assetsUrl="/pdfjs/" />
```

## Example

`apps/playground/src/recipes/document-viewer.tsx`

```tsx
import { DocumentViewer } from 'basalt-ui/content'
// The worker comes from the `pdfjs-dist` in the app's own dependencies, at the version basalt-ui resolves.
// oxlint-disable-next-line import/default -- Vite's `?url` import: the default export is the emitted worker's address
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

// The app serves `wasm/`, `cmaps/`, `standard_fonts/` and `iccs/` of `pdfjs-dist` under this path.
const assetsUrl = `${import.meta.env.BASE_URL}pdfjs/`

export function ScanPane({ file, name }: { file: Blob; name: string }) {
  return (
    // The viewer fills the height its parent gives it and scrolls inside.
    <div className="h-120">
      <DocumentViewer blob={file} title={name} workerSrc={workerSrc} assetsUrl={assetsUrl} />
    </div>
  )
}
```
