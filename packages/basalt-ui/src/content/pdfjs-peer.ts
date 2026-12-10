export type PdfjsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs')

/**
 * A load singleton over `importer`: every caller shares one attempt, and an engine that does not
 * resolve gives `null` and one dev-only console warning that names the fix, never a throw.
 */
export function createPdfjsLoader(
  importer: () => Promise<PdfjsModule>,
): () => Promise<PdfjsModule | null> {
  let promise: Promise<PdfjsModule | null> | null = null
  return () => {
    promise ??= importer().catch((error: unknown) => {
      if (process.env['NODE_ENV'] !== 'production') {
        console.warn(
          '[basalt] DocumentViewer: PDFs are off — the `pdfjs-dist` dependency of basalt-ui did not load ' +
            `(${error instanceof Error ? error.message : String(error)}). ` +
            'Reinstall the dependencies from the lockfile',
        )
      }
      return null
    })
    return promise
  }
}

/** The module loads on first use. The legacy build, because iOS Safari lacks what the modern one needs. */
export const loadPdfjs = createPdfjsLoader(() => import('pdfjs-dist/legacy/build/pdf.mjs'))
