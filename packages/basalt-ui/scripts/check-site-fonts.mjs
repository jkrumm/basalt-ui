// The faces of a built Astro page: `node check-site-fonts.mjs <dist> [page]`. The page loads its token
// sheet beside <BasaltFonts />, so the font variables must still name the families the page declares,
// nothing is preloaded and the body face is one file. Run by pack-consumers.sh over a site built from
// the tarball.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const [dist = 'dist', page = 'index.html'] = process.argv.slice(2)
const html = readFileSync(join(dist, page), 'utf8')
const fail = (message) => {
  console.error('FAILED: ' + message)
  process.exit(1)
}

// Every sheet of the page in document order: inline styles and linked files.
const sheets = [
  ...html.matchAll(
    /<style[^>]*>([\s\S]*?)<\/style>|<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g,
  ),
].map(([, inline, href]) => inline ?? readFileSync(join(dist, href), 'utf8'))
const css = sheets.join('\n')

const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body]) => ({
  family: /font-family:\s*["']?([^;"']+)/.exec(body)?.[1],
  url: /url\(["']?([^"')]+)/.exec(body)?.[1],
}))

// The cascade over the root rules, which carry no media query or layer: higher specificity, then later.
const rootValue = (name) => {
  let winner = { rank: -1, value: undefined }
  for (const [, selectors, body] of css.matchAll(/([^{}]+){([^{}]*)}/g)) {
    const value = new RegExp('(?:^|;)\\s*' + name + ':([^;]+)').exec(body)?.[1]?.trim()
    if (value === undefined) continue
    for (const selector of selectors.split(',').map((part) => part.trim())) {
      if (!/^(html)?(:root)+$/.test(selector)) continue
      const rank = selector.match(/:root/g).length * 10 + (selector.startsWith('html') ? 1 : 0)
      if (rank >= winner.rank) winner = { rank, value }
    }
  }
  return winner.value
}

for (const [token, face] of [
  ['--basalt-font-sans', '--font-basalt-sans'],
  ['--basalt-font-mono', '--font-basalt-mono'],
]) {
  const value = rootValue(token)
  if (value !== 'var(' + face + ')') fail(token + ' is ' + value + ', not var(' + face + ')')
  const family = rootValue(face)?.split(',')[0]?.replaceAll(/["']/g, '')
  if (!faces.some((f) => f.family === family))
    fail(token + ' names ' + family + ', which the page never declares')
}

if (/<link[^>]+rel="preload"[^>]+as="font"/.test(html)) fail('the page preloads a font')

const digits = faces.find((f) => f.family === 'Head Digits')?.url
if (digits === undefined) fail('the page declares no Head Digits face')
if (!faces.some((f) => f.family?.startsWith('Nunito Sans-') && f.url === digits))
  fail('Head Digits loads ' + digits + ', not the body face file')
// Astro's Fonts API writes under `_astro/fonts/`; a face file beside it is Vite's second copy of one.
const copies = readdirSync(join(dist, '_astro')).filter((f) =>
  /^nunito-sans-latin-wght.*woff2$/.test(f),
)
if (copies.length > 0) fail('a second copy of the body face is built: ' + copies.join(', '))

console.log(
  'site fonts: the token sheet loses to the declared faces, no preload, one body face file',
)
