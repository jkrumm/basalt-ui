/**
 * shiki singleton — lazy dynamic-import, mirrors the streaming-markdown.tsx
 * pattern (dynamic import + `.catch` degrade, no unhandled rejection, no crash).
 *
 * Dual TextMate themes (`github-light-high-contrast`/`github-dark-default`: every dark token clears 4.5:1 on the
 * inset surface; the light comment color does not, so `CodeBlock` mixes ink into the light tokens) baked into the output as `--shiki-*` CSS
 * vars via `defaultColor: false` (docs/CONTENT-SPEC.md decision 3) — a scheme flip is then
 * pure CSS with zero re-highlighting. Which regex engine runs it: see `createEngine`.
 *
 * Not part of the public surface — `CodeBlock` is the only consumer. `shiki` is imported ONLY as a
 * type here (erased at compile time); the runtime import is fully dynamic so importing
 * `basalt-ui/content` never eagerly loads it.
 */
import type { GrammarState, HighlighterCore, LanguageInput, RegexEngine } from 'shiki'
import { normalizeLang } from './grammar-names'
import { LANG_LOADERS } from './grammars'

const THEME_LIGHT = 'github-light-high-contrast'
const THEME_DARK = 'github-dark-default'

/**
 * shiki stops tokenising a line after 500 ms by default and leaves the rest mis-scoped (`:` and `=`
 * in `const x: number = 1` come back variable-blue instead of keyword-red). The first pass over a
 * grammar compiles its regexes lazily and blows that budget on a loaded host, so the same code
 * highlighted twice differed. 0 is "no limit": the colors never depend on how busy the host is.
 */
const NO_TIME_LIMIT = 0

let highlighterPromise: Promise<HighlighterCore | null> | null = null
let warnedMissingPeer = false

/** Dev-only, once per process: the highlighter peers did not resolve, so code stays unhighlighted. */
function warnMissingPeer(error: unknown): void {
  if (warnedMissingPeer || process.env['NODE_ENV'] === 'production') return
  warnedMissingPeer = true
  console.warn(
    '[basalt] CodeBlock: syntax highlighting is off — a dependency of basalt-ui did not load ' +
      `(${error instanceof Error ? error.message : String(error)}). Code renders unhighlighted. ` +
      'Reinstall the dependencies from the lockfile.',
  )
}

/**
 * Oniguruma as wasm, because the first pass over a grammar compiles its regexes on the main thread:
 * in WebKit a first TypeScript block held one frame for 1.6 s with the JavaScript engine and for
 * about 0.15 s with this one. The JavaScript engine stays for a host that refuses wasm (a CSP without
 * `wasm-unsafe-eval`); `forgiving` keeps it from throwing on partial code.
 */
async function createEngine(): Promise<RegexEngine> {
  try {
    const { createOnigurumaEngine } = await import('shiki/engine/oniguruma')
    // awaited here: the module decodes its binary on import, and throws there where it cannot
    return await createOnigurumaEngine(await import('shiki/wasm'))
  } catch {
    const { createJavaScriptRegexEngine } = await import('shiki/engine/javascript')
    return createJavaScriptRegexEngine({ forgiving: true })
  }
}

async function loadHighlighter(): Promise<HighlighterCore | null> {
  const { createHighlighterCore } = await import('shiki/core')
  return createHighlighterCore({
    themes: [
      import('@shikijs/themes/github-light-high-contrast'),
      import('@shikijs/themes/github-dark-default'),
    ],
    langs: [],
    engine: createEngine(),
  })
}

/** Module-level singleton — resolves once; every caller shares the same highlighter instance. */
function getHighlighter(): Promise<HighlighterCore | null> {
  highlighterPromise ??= loadHighlighter().catch((error: unknown) => {
    warnMissingPeer(error)
    return null
  })
  return highlighterPromise
}

/** Loads `lang` into the shared highlighter on demand (no-op if already loaded). */
async function ensureLanguage(highlighter: HighlighterCore, lang: string): Promise<boolean> {
  if (highlighter.getLoadedLanguages().includes(lang)) return true
  if (!Object.hasOwn(LANG_LOADERS, lang)) return false
  const loadLang = LANG_LOADERS[lang]
  if (!loadLang) return false
  try {
    await highlighter.loadLanguage(loadLang() as LanguageInput)
    return true
  } catch (error) {
    warnMissingPeer(error)
    return false
  }
}

/** Grammars whose first pass is behind them, so their next block is colored in one go. */
const warmed = new Set<string>()

/** Longest a first pass runs before it lets the page paint. */
const SLICE_MS = 16

const afterPaint = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve))
  })

/**
 * A grammar compiles its regexes on the first lines that reach them, which is most of what a first
 * highlight costs. In a browser that pass runs line by line, after the plain block has painted and
 * with a frame between slices; the `codeToHtml` that follows finds the regexes compiled. A server has
 * no frame to hold.
 */
async function warmGrammar(
  highlighter: HighlighterCore,
  code: string,
  lang: string,
): Promise<void> {
  if (warmed.has(lang) || typeof requestAnimationFrame !== 'function') return
  await afterPaint()
  let started = performance.now()
  let grammarState: GrammarState | undefined
  for (const line of code.split('\n')) {
    if (performance.now() - started > SLICE_MS) {
      await afterPaint()
      started = performance.now()
    }
    grammarState = highlighter.getLastGrammarState(line, {
      lang,
      theme: THEME_LIGHT,
      tokenizeTimeLimit: NO_TIME_LIMIT,
      ...(grammarState && { grammarState }),
    })
  }
  warmed.add(lang)
}

/**
 * Highlight `code` as `lang` via the shared shiki singleton. Returns `null` (never throws) when:
 *  - `shiki` did not load (the dynamic import rejected), or
 *  - `lang` is not in the curated {@link LANG_LOADERS} map (an unsupported/unknown language never
 *    gets a wasted highlight pass — the caller renders plain mono instead).
 */
export async function highlightCode(code: string, lang: string): Promise<string | null> {
  const highlighter = await getHighlighter()
  if (!highlighter) return null

  const normalized = normalizeLang(lang)
  const loaded = await ensureLanguage(highlighter, normalized)
  if (!loaded) return null

  try {
    await warmGrammar(highlighter, code, normalized)
    return highlighter.codeToHtml(code, {
      lang: normalized,
      themes: { light: THEME_LIGHT, dark: THEME_DARK },
      defaultColor: false,
      tokenizeTimeLimit: NO_TIME_LIMIT,
    })
  } catch {
    return null
  }
}

/**
 * Longest source that is highlighted. A server render runs shiki on the request's thread for
 * whatever a model wrote into a fence: measured on the mini, about 5 ms per 1000 characters and 15
 * times the source in markup (50 000 characters: 250 ms, 750 KB), so a larger block stays plain on
 * the server and in the browser alike (hydration needs the same answer on both sides). The cost of
 * a render is then bounded per fence, and in total by the size of the message the host accepts.
 */
const MAX_HIGHLIGHT_CHARS = 50_000

/** Whether `code` as `lang` is worth waiting on: a grammar the curated map loads, of a size shiki is asked for. */
export function canHighlight(lang: string, code: string): boolean {
  return code.length <= MAX_HIGHLIGHT_CHARS && Object.hasOwn(LANG_LOADERS, normalizeLang(lang))
}

/** One highlight for one source: the promise to suspend on, and the markup once it has settled. */
export type Highlight = {
  promise: Promise<string | null>
  /** `undefined` while pending; the markup, or `null` for "stays plain", once settled. */
  settled?: { html: string | null }
  /** A render has taken the settled markup: the entry is no longer a retry waiting to happen. */
  read?: boolean
}

/**
 * Source characters the cache keeps (about 15 times that in markup), up to twice that while entries
 * wait unread (see `evict`). A settled block asks for the
 * same source on every render and on the server render before it, so a hit is the common case; the
 * bound only stops a long-lived page that shows ever-new sources from holding them all.
 */
const CACHE_CHARS = 500_000
const cache = new Map<string, Highlight>()
let cachedChars = 0

/**
 * Drops the least recently asked-for settled entries until the cache fits. A pending entry is still awaited by a
 * render, and a settled one nobody has read yet is a suspended boundary's retry about to happen, so
 * both stay until the cache is twice over budget (a render that was aborted never reads its entry).
 */
function evict(): void {
  for (const [limit, evictable] of [
    [CACHE_CHARS, (entry: Highlight): boolean => entry.read === true],
    [2 * CACHE_CHARS, (entry: Highlight): boolean => entry.settled !== undefined],
  ] as const) {
    for (const [key, entry] of cache) {
      if (cachedChars <= limit) return
      if (!evictable(entry)) continue
      cache.delete(key)
      cachedChars -= key.length
    }
  }
}

/**
 * The highlight of `code` as `lang`, one per distinct pair. A render passes `promise` to `use`,
 * which suspends until it has settled, so the server render waits for the markup and the client's first
 * hydration pass finds it already there when the same process rendered it (tests, a dev server).
 * `NUL` cannot occur in a language name, so the key is unambiguous.
 */
export function getHighlight(code: string, lang: string): Highlight {
  const key = `${lang}\0${code}`
  const hit = cache.get(key)
  if (hit) {
    if (hit.settled) hit.read = true
    // Map order is recency, so the eviction below drops what no render has asked for in the longest time.
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  const entry: Highlight = {
    promise: highlightCode(code, lang).then((html) => {
      entry.settled = { html }
      // what React's `use` reads to answer without suspending
      Object.assign(entry.promise, { status: 'fulfilled', value: html })
      return html
    }),
  }
  cache.set(key, entry)
  cachedChars += key.length
  evict()
  return entry
}
