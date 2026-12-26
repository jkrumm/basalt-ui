/**
 * Compiles a layout fixture into one self-contained document: its Tailwind entry through the CLI and its bundle in
 * memory. A page with its own body or script calls `compileSheet` and `bundleFixture` and writes its own HTML.
 *
 * It names no `src/` sheet and no playground file: `scripts/layout-select.ts` picks a test by the path literal in the
 * test's own source, so each test passes the sheets it reads.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PACKAGE = join(import.meta.dirname, '..', '..', '..')
const REPO_ROOT = join(PACKAGE, '..', '..')

/** The place of the bundle's own CSS (the CSS modules its entry imports) among a document's `sheets`. */
export const BUNDLE_CSS = 'bundle-css'

const DEFINE_NODE_ENV = { 'process.env.NODE_ENV': JSON.stringify('production') }
/** Replaces the whole `process.env` object, for a bundle that reads more of it than `NODE_ENV`. */
export const DEFINE_PROCESS_ENV = { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) }

/** `basalt-ui` and `basalt-ui/<path>` resolve to the source, as the playground's Vite alias does. */
export const basaltSource: Bun.BunPlugin = {
  name: 'basalt-ui-src',
  setup(build) {
    build.onResolve({ filter: /^basalt-ui(\/|$)/ }, ({ path }) => {
      const base = join(PACKAGE, 'src', path.slice('basalt-ui/'.length))
      const hit = [
        `${base}.tsx`,
        `${base}.ts`,
        join(base, 'index.ts'),
        join(base, 'index.tsx'),
      ].find(existsSync)
      return hit ? { path: hit } : undefined
    })
  },
}

/** Code safe inside an inline `<script>`. */
export const inlineScript = (code: string): string => code.replaceAll('</script', '<\\/script')

/** The CSS the Tailwind CLI compiles from the entry sheet at `css`; `name` leads the error. */
export function compileSheet(name: string, css: string): string {
  const scratch = mkdtempSync(join(tmpdir(), 'layout-sheet-'))
  try {
    const out = join(scratch, 'out.css')
    const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
    const run = Bun.spawnSync([cli, '--input', css, '--output', out], {
      cwd: REPO_ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (run.exitCode !== 0) throw new Error(`${name}: tailwind failed:\n${run.stderr.toString()}`)
    return readFileSync(out, 'utf8')
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

type Bundle = {
  /** Leads the error. */
  readonly name: string
  /** The fixture's entry module. */
  readonly entry: string
  readonly define?: Record<string, string>
  readonly plugins?: Bun.BunPlugin[]
}

/** The fixture's script, safe to inline, and the CSS its modules import. */
export async function bundleFixture({
  name,
  entry,
  define = DEFINE_NODE_ENV,
  plugins = [],
}: Bundle): Promise<{ js: string; css: string }> {
  const build = await Bun.build({ entrypoints: [entry], target: 'browser', plugins, define })
  if (!build.success) throw new Error(`${name}: ${entry} did not build:\n${build.logs.join('\n')}`)
  const js = await build.outputs.find((output) => output.kind === 'entry-point')!.text()
  const sheets = build.outputs.filter((output) => output.path.endsWith('.css'))
  const css = (await Promise.all(sheets.map((sheet) => sheet.text()))).join('\n')
  return { js: inlineScript(js), css }
}

/** The HTML of a page that mounts a bundled fixture into `#root`, titled `name`. */
export async function compileFixtureDocument({
  css,
  sheets = [],
  theme,
  ...bundle
}: Bundle & {
  /** The Tailwind entry sheet. */
  readonly css: string
  /** What follows the compiled sheet, in order: sheet files inlined as they are, and `BUNDLE_CSS`. */
  readonly sheets?: readonly string[]
  /** The `data-theme` of the root; a page without it follows the browser. */
  readonly theme?: 'light' | 'dark'
}): Promise<string> {
  const compiled = compileSheet(bundle.name, css)
  const built = await bundleFixture(bundle)
  const styles = [
    compiled,
    ...sheets.map((sheet) => (sheet === BUNDLE_CSS ? built.css : readFileSync(sheet, 'utf8'))),
  ]
  return (
    `<!doctype html><html lang="en"${theme ? ` data-theme="${theme}"` : ''}><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>${bundle.name}</title>${styles.map((style) => `<style>${style}</style>`).join('')}</head>` +
    `<body><div id="root"></div><script type="module">${built.js}</script></body></html>`
  )
}
