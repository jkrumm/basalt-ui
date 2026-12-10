// A recipe file the playground typecheck compiles; gen-docs copies the region into the part's doc.
// #region example:DocumentViewer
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
// #endregion
