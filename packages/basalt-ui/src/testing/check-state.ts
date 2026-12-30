/**
 * `checkState` and `writeStateIndex`: one check of one screen state in a real browser, and a static
 * index of the pictures. The check reuses `quality` and `expectShellInvariants` and runs all of
 * them, so one run names every failure.
 */

import { quality } from './quality'
import type { PageLike } from './quality'
import { expectShellInvariants, measureShell } from './shell-invariants'
import type { ShellInvariantsPage, ShellInvariantState } from './shell-invariants'
import { readAnswer } from './states'
import type { ScreenState, StateServer } from './states'

/** The part of a Playwright `Page` the check reads. A real `Page` is assignable to it. */
export type StateCheckPage = PageLike &
  ShellInvariantsPage & {
    goto(url: string): Promise<unknown>
    on(event: never, listener: never): unknown
    off(event: never, listener: never): unknown
    screenshot(options: { path: string; animations: 'disabled' }): Promise<unknown>
  }

export interface CheckStateOptions<TPage> {
  server: StateServer<TPage>
  /** The state to open, a key of the server's states. */
  name: string
  /** Where to write the picture, taken after the open step and before the checks. */
  picture?: string
}

export interface StateResult {
  name: string
  route: string
  /** The picture's path, absolute or relative to the index's directory. */
  picture?: string
  failures: string[]
}

interface ConsoleMessageLike {
  type(): string
  text(): string
  location(): { url: string }
}

/** No request started or ended for this long: the screen has what it asked for. */
const QUIET_MS = 500
/** A screen that keeps asking (a poll) is checked as it is after this long. */
const SETTLE_LIMIT_MS = 10_000
const OPEN_LIMIT_MS = 5000

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** The paths a state answers with an error status on purpose. */
function declaredFailures(state: ScreenState<never>): Set<string> {
  const paths = new Set<string>()
  for (const [key, value] of Object.entries(state.api)) {
    const answer = readAnswer(value)
    if ('status' in answer && answer.status >= 400) paths.add(key.slice(key.indexOf(' ') + 1))
  }
  return paths
}

async function runShellCheck(page: StateCheckPage, opened: boolean): Promise<void> {
  const reading = await page.evaluate(measureShell)
  if (reading.header === null) return
  const current: ShellInvariantState =
    reading.railVisible && reading.railState === 'collapsed' ? 'collapsed' : 'expanded'
  const other: ShellInvariantState = current === 'expanded' ? 'collapsed' : 'expanded'
  // An open overlay blocks the rail toggle. Without one both states run, ending where the page began.
  const states = opened || !reading.railVisible ? [current] : [other, current]
  await expectShellInvariants(page, { states })
}

/**
 * Opens one state, runs its open step, takes the picture and runs `quality.axe`, `textOverflow`,
 * `focusNotObscured`, the shell invariants where a shell is on the page, `overflow`, "no console
 * error" and "no unanswered request". Returns every failure; an empty list is a pass. A console line
 * about a status the state declares is no failure.
 *
 * @useWhen a test loops over the states of `defineStates` and wants each screen held to the same checks
 * @neverWhen the assertion is about one behaviour (write it in the test)
 * @instead quality
 *
 * @example
 * for (const name of Object.keys(states)) {
 *   const picture = `shots/${name}.png`
 *   const failures = await checkState(page, { server, name, picture })
 *   results.push({ name, route: states[name].route, picture: `${name}.png`, failures })
 * }
 */
export async function checkState<TPage>(
  page: StateCheckPage,
  options: CheckStateOptions<TPage>,
): Promise<string[]> {
  const { server, name, picture } = options
  const state = server.states[name]
  if (state === undefined) throw new Error(`checkState: unknown state "${name}"`)
  const failures: string[] = []
  const declared = declaredFailures(state as ScreenState<never>)
  const before = server.unanswered().length
  const unanswered = (): string[] => [
    ...new Set(
      server
        .unanswered()
        .slice(before)
        .filter((entry) => entry.state === name)
        .map((entry) => entry.request),
    ),
  ]

  const errors: { text: string; path: string }[] = []
  let lastActivity = Date.now()
  const active = (): void => {
    lastActivity = Date.now()
  }
  const listeners = {
    console: (line: ConsoleMessageLike) => {
      if (line.type() !== 'error') return
      const from = line.location().url
      errors.push({ text: line.text(), path: URL.canParse(from) ? new URL(from).pathname : '' })
    },
    pageerror: (error: Error) => {
      errors.push({ text: error.message, path: '' })
    },
    request: active,
    requestfinished: active,
    requestfailed: active,
  }

  const step = async (label: string, run: () => Promise<unknown>): Promise<void> => {
    try {
      await run()
    } catch (error) {
      const text = message(error)
      failures.push(text.startsWith(label) ? text : `${label}: ${text}`)
    }
  }

  const settle = async (atLeast: number): Promise<void> => {
    const start = Date.now()
    active()
    while (Date.now() - start < SETTLE_LIMIT_MS) {
      if (Date.now() - start >= atLeast && Date.now() - lastActivity >= QUIET_MS) return
      await new Promise((done) => setTimeout(done, 50))
    }
  }

  for (const [event, listener] of Object.entries(listeners)) {
    page.on(event as never, listener as never)
  }
  try {
    const target = new URL(state.route, server.url)
    target.searchParams.set('lab', name)
    await step('open the page', () => page.goto(target.href))
    await settle(Math.max(0, ...(state.events ?? []).map((event) => event.after)))
    const { open } = state
    if (open !== undefined) {
      await step('open step', async () => {
        const element = await open.call(state, page as TPage)
        await element.waitFor({ state: 'visible', timeout: OPEN_LIMIT_MS })
      })
      await settle(0)
    }
    if (picture !== undefined) {
      await step('picture', () => page.screenshot({ path: picture, animations: 'disabled' }))
    }
    await step('quality.axe', () => quality.axe(page))
    await step('quality.textOverflow', () => quality.textOverflow(page))
    await step('quality.focusNotObscured', async () => {
      try {
        await quality.focusNotObscured(page)
      } catch (error) {
        // a loading or empty screen may hold nothing to focus
        if (!message(error).includes('Tab reached no focusable element')) throw error
      }
    })
    await step('expectShellInvariants', () => runShellCheck(page, open !== undefined))
    // last: after its resizes headless Chrome can hang in a later hit test or click
    await step('quality.overflow', () => quality.overflow(page))
  } finally {
    for (const [event, listener] of Object.entries(listeners)) {
      page.off(event as never, listener as never)
    }
  }

  const missing = unanswered()
  const expected = new Set([...declared, ...missing.map((r) => r.slice(r.indexOf(' ') + 1))])
  for (const error of errors) {
    if (error.text.startsWith('Failed to load resource') && expected.has(error.path)) continue
    failures.push(`console error: ${error.text}`)
  }
  for (const request of missing) failures.push(`unanswered request: ${request}`)
  return failures
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

const PAGE_STYLE =
  ':root{color-scheme:light dark}body{font-family:system-ui,sans-serif;margin:24px}' +
  'ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;padding:0;list-style:none}' +
  'img{display:block;width:100%;border:1px solid}pre{white-space:pre-wrap}'

/**
 * Writes `<dir>/index.html`: the pictures grouped by the name before the first `-`, each marked ok or
 * with its failures; a click opens `<route>?lab=<name>` on the server at `url`, else on the page's own
 * origin. Returns the file's path.
 *
 * @useWhen a run of `checkState` should leave one page a person can look through
 * @neverWhen the results feed a machine (keep the array)
 * @instead checkState
 *
 * @example
 * await writeStateIndex('shots', results, { url: 'http://127.0.0.1:4400' })
 */
export async function writeStateIndex(
  dir: string,
  results: readonly StateResult[],
  options: { url?: string } = {},
): Promise<string> {
  const [{ mkdir, writeFile }, path] = await Promise.all([
    import('node:fs/promises'),
    import('node:path'),
  ])
  const root = path.resolve(dir)

  const card = (result: StateResult): string => {
    const separator = result.route.includes('?') ? '&' : '?'
    const href = `${options.url ?? ''}${result.route}${separator}lab=${encodeURIComponent(result.name)}`
    const source =
      result.picture === undefined
        ? undefined
        : path
            .relative(root, path.resolve(root, result.picture))
            .split(path.sep)
            .map(encodeURIComponent)
            .join('/')
    const image = source === undefined ? '' : `<img src="${source}" alt="" loading="lazy">`
    const verdict =
      result.failures.length === 0 ? 'ok' : `<pre>${escapeHtml(result.failures.join('\n'))}</pre>`
    return `<li><a href="${escapeHtml(href)}">${image}${escapeHtml(result.name)}</a> ${verdict}</li>`
  }

  const groups = new Map<string, StateResult[]>()
  for (const result of results) {
    const group = result.name.split('-')[0] ?? result.name
    groups.set(group, [...(groups.get(group) ?? []), result])
  }
  const body =
    results.length === 0
      ? '<p>No pictures yet. Run make ui-states.</p>'
      : [...groups]
          .map(
            ([group, list]) => `<h2>${escapeHtml(group)}</h2><ul>${list.map(card).join('')}</ul>`,
          )
          .join('\n')

  await mkdir(root, { recursive: true })
  const file = path.join(root, 'index.html')
  await writeFile(
    file,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Screen states</title><style>${PAGE_STYLE}</style><h1>Screen states</h1>\n${body}\n</html>\n`,
  )
  return file
}
