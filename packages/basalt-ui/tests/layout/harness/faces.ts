/**
 * Every layout document draws the package's real faces. The harness serves a document's HTML and
 * nothing beside it, so a relative woff2 URL from `fonts.css` resolves to nothing and geometry would be
 * measured in the system sans: the URLs go in as data URLs, and the faces load before anything is
 * measured. A woff2 name that is not in `src/css/files` throws here.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const FONT_FILES = join(import.meta.dirname, '..', '..', '..', 'src', 'css', 'files')

const dataUrls = new Map<string, string>()

function dataUrl(name: string): string {
  let url = dataUrls.get(name)
  if (url === undefined) {
    url = `data:font/woff2;base64,${readFileSync(join(FONT_FILES, name)).toString('base64')}`
    dataUrls.set(name, url)
  }
  return url
}

export const inlineFaceUrls = (source: string): string =>
  source.replaceAll(
    /url\(["']?[^"')]*?([\w-]+\.woff2)["']?\)/g,
    (_, name: string) => `url(${dataUrl(name)})`,
  )

/** Resolves in the page once every face of the document is loaded. */
export const FACES_LOADED =
  'Promise.all([...document.fonts].map((face) => face.load())).then(() => undefined)'

export function withFaces(html: string): string {
  const inlined = inlineFaceUrls(html)
  if (inlined === html) return html
  // In the document's own module script, before it renders, so no label is drawn in a fallback.
  return inlined.replace('<script type="module">', (tag) => `${tag}await ${FACES_LOADED};\n`)
}
