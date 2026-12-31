/**
 * The untouched stock files `init` may replace or delete whole. A file is stock only when its
 * normalised text hashes to one of the literals below: no pattern, no fuzzy match. Anything else is
 * the app's own and `init` leaves it byte-identical; `doctor` names what it needs. Plain `node:`
 * built-ins only: the CLI runs under plain Node.
 */
import { createHash } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

export type StockKind =
  | 'vite.config'
  | 'index.html'
  | 'main.tsx'
  | 'App.tsx'
  | 'App.css'
  | 'index.css'
  | 'astro.config'
  | 'tsconfig.json'
  | 'index.astro'
  | '.oxlintrc.json'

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
 * main.tsx, App.tsx, App.css, index.css, .oxlintrc.json) and of withastro `examples/minimal` and
 * `examples/framework-react` (astro.config), and of `examples/minimal`'s `src/pages/index.astro`. The files sit in `tests/fixtures/stock`; a new
 * create-vite release adds its hashes here, it never replaces these.
 */
export const STOCK: Record<StockKind, readonly string[]> = {
  'vite.config': ['acf23e8355485fb0aecccdeb469041fdab24fa3644c4cd9421470a21c179ba21'],
  'index.html': ['4b69723a1814e121d3c839e523dca578ba1bb9a332d983ec51735bf8dda87a32'],
  'main.tsx': ['718770f085e27abf1b256574f9c2bc27697f3ae16ef4c87b8d905b6f8f96a19e'],
  'App.tsx': ['ca0d3baff060cb588749c9cd680cb078b069201effb3e0da5364fc43b172492e'],
  'App.css': ['d35949f270f5c2a48d69c73592b15af0201712b97665623b199ef27357d81f32'],
  'index.css': ['de6e4bfec2640cb100bc4761220fcfb1ee0328244c28fe16a6a79fc78957a514'],
  '.oxlintrc.json': ['de3abad5ea6c4c6a7efc615f8a427fae3e4924942f53c0bc19a75a14580a06d8'],
  'tsconfig.json': ['289ff3248b2fa8fb30f55d6d1d2f56cae214337566846c4c7c4681134fb9674b'],
  'astro.config': [
    '9dba99f58dd1a82988fd870a6c22da917ec73115e174117199387d9e88b48b25',
    '8cb622dcf253d797c0f211f60ca45ea3d15b895ca420f60049939e72d5ac855b',
  ],
  'index.astro': ['3e7e7b420b514c513ed525165435b6cefb20f1bd116d1d5589df1fffd5d8c47a'],
}

/**
 * sha256 of the raw bytes of create-vite 9.4.0 `template-react-ts`'s demo assets, by path from the app
 * directory: the logos and hero image the stock `App.tsx` imports, the sprite sheet and the favicon its
 * `index.html` links. An asset is the app's own the moment one byte differs.
 */
export const STOCK_ASSETS: Readonly<Record<string, string>> = {
  'src/assets/hero.png': '881ffbcaafc212e49addad08846a5b82761355fa20624253af3477ba33262c5c',
  'src/assets/react.svg': '35ef61ed53b323ae94a16a8ec659b3d0af3880698791133f23b084085ab1c2e5',
  'src/assets/vite.svg': '5be21acd42eb7b896e517f4e0f0f11eb5c5d9e54fbbcebe9453f033008fcca6f',
  'public/icons.svg': 'b45fa506195cfcdef406ba9f0c77b36ddc1a7c224040926ec70abc2fdea7b93a',
  'public/favicon.svg': '61bc9a161de58248288e6905425d7180f0624c2865007b97d763fdac12043a66',
}

const sha256 = (data: string | Uint8Array): string =>
  createHash('sha256').update(data).digest('hex')

export const isStockAsset = (path: string, bytes: Uint8Array): boolean =>
  STOCK_ASSETS[path] === sha256(bytes)

/** Deletes `path` (from the app directory `appRel`) when it is create-vite's untouched asset; true when it did. */
export function removeStockAsset(root: string, appRel: string, path: string): boolean {
  const abs = resolve(root, appRel, path)
  try {
    if (!isStockAsset(path, readFileSync(abs))) return false
    rmSync(abs)
    return true
  } catch {
    return false
  }
}

export const isStock = (kind: StockKind, text: string): boolean =>
  STOCK[kind].includes(sha256(normalise(text, kind)))
