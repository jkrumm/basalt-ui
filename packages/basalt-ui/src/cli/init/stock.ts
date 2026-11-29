/**
 * The untouched stock files `init` may replace or delete whole. A file is stock only when its
 * normalised text hashes to one of the literals below: no pattern, no fuzzy match. Anything else is
 * the app's own and `init` leaves it byte-identical; `doctor` names what it needs. Plain `node:`
 * built-ins only: the CLI runs under plain Node.
 */
import { createHash } from 'node:crypto'

export type StockKind =
  | 'vite.config'
  | 'index.html'
  | 'main.tsx'
  | 'App.tsx'
  | 'App.css'
  | 'index.css'
  | 'astro.config'

/**
 * CRLF to LF, trailing blanks off every line, the whole trimmed. create-vite writes the project name
 * into `<title>`, so an `index.html` is compared with the title emptied.
 */
export function normalise(text: string, kind: StockKind): string {
  const lines = text
    .replaceAll('\r\n', '\n')
    .split('\n')
    .map((line) => line.trimEnd())
  const flat = lines.join('\n').trim()
  return kind === 'index.html' ? flat.replace(/<title>[\s\S]*?<\/title>/, '<title></title>') : flat
}

/**
 * sha256 of the normalised files of create-vite 9.4.0 `template-react-ts` (vite.config, index.html,
 * main.tsx, App.tsx, App.css, index.css) and of withastro `examples/minimal` and
 * `examples/framework-react` (astro.config). The files sit in `tests/fixtures/stock`; a new
 * create-vite release adds its hashes here, it never replaces these.
 */
export const STOCK: Record<StockKind, readonly string[]> = {
  'vite.config': ['acf23e8355485fb0aecccdeb469041fdab24fa3644c4cd9421470a21c179ba21'],
  'index.html': ['4b69723a1814e121d3c839e523dca578ba1bb9a332d983ec51735bf8dda87a32'],
  'main.tsx': ['718770f085e27abf1b256574f9c2bc27697f3ae16ef4c87b8d905b6f8f96a19e'],
  'App.tsx': ['ca0d3baff060cb588749c9cd680cb078b069201effb3e0da5364fc43b172492e'],
  'App.css': ['d35949f270f5c2a48d69c73592b15af0201712b97665623b199ef27357d81f32'],
  'index.css': ['de6e4bfec2640cb100bc4761220fcfb1ee0328244c28fe16a6a79fc78957a514'],
  'astro.config': [
    '9dba99f58dd1a82988fd870a6c22da917ec73115e174117199387d9e88b48b25',
    '8cb622dcf253d797c0f211f60ca45ea3d15b895ca420f60049939e72d5ac855b',
  ],
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex')

export const isStock = (kind: StockKind, text: string): boolean =>
  STOCK[kind].includes(sha256(normalise(text, kind)))
