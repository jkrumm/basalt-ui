/**
 * Playwright, resolved from the CONSUMER (it is not a basalt dependency) and typed through the
 * minimal structural surface `shot` uses: the package never imports it at build time.
 */
import { createRequire } from 'node:module'
import { join, relative } from 'node:path'

import { execCommand, playwrightInstall } from '../package-manager'
import { findPlaywright } from '../playwright-home'
import type { Scheme } from './types'

/** The line naming the install, for the package manager `dir` uses. */
export const installLine = (dir: string): string =>
  `basalt-ui shot needs Playwright: ${playwrightInstall(dir)}`

/** A headless Chromium reports `(hover: none)`; these make its primary input a mouse so `@media (hover: hover)` applies. */
export const POINTER_ARGS = [
  '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
]

export type Box = { x: number; y: number; width: number; height: number }

export type ShotOptions = {
  path: string
  animations: 'disabled' | 'allow'
  caret: 'hide'
  fullPage?: boolean
  clip?: Box
  timeout?: number
}

export type PwLocator = {
  first(): PwLocator
  last(): PwLocator
  count(): Promise<number>
  hover(options?: { timeout?: number }): Promise<void>
  boundingBox(): Promise<Box | null>
  waitFor(options: { state: 'visible'; timeout: number }): Promise<void>
  screenshot(options: ShotOptions): Promise<unknown>
  evaluate<R>(fn: (el: Element, selector: string) => R, selector?: string): Promise<R>
}

export type PwPage = {
  goto(url: string, options: { waitUntil: 'load' | 'networkidle' }): Promise<unknown>
  /** Resolves when the load state is reached; rejects after `timeout` ms. */
  waitForLoadState(state: 'networkidle', options: { timeout: number }): Promise<void>
  setDefaultTimeout(ms: number): void
  setViewportSize(size: { width: number; height: number }): Promise<void>
  locator(selector: string): PwLocator
  evaluate<R>(expression: string): Promise<R>
  evaluate<R, A>(fn: (arg: A) => R, arg: A): Promise<R>
  setContent(html: string, options: { waitUntil: 'load' }): Promise<void>
  keyboard: { press(key: string): Promise<void> }
  mouse: { move(x: number, y: number): Promise<void> }
  screenshot(options: ShotOptions): Promise<unknown>
  /** Only `pageerror`: an uncaught exception in the page. */
  on(event: 'pageerror', handler: (error: Error) => void): unknown
  off(event: 'pageerror', handler: (error: Error) => void): unknown
}

export type PwContext = {
  newPage(): Promise<PwPage>
  addInitScript(script: string): Promise<unknown>
  addCookies(cookies: { name: string; value: string; url: string }[]): Promise<unknown>
  close(): Promise<void>
}

export type ContextOptions = {
  viewport: { width: number; height: number }
  deviceScaleFactor: number
  isMobile: boolean
  hasTouch: boolean
  colorScheme: Scheme
  reducedMotion: 'reduce' | 'no-preference'
}

export type PwBrowser<C extends PwContext = PwContext> = {
  newContext(options: ContextOptions): Promise<C>
}

type PwServer = { wsEndpoint(): string; kill(): Promise<void> }
type LaunchOptions = { channel?: string; chromiumSandbox: boolean; args: string[] }
export type Playwright<B extends PwBrowser = PwBrowser> = {
  chromium: {
    launchServer(options: LaunchOptions): Promise<PwServer>
    connect(ws: string): Promise<B>
  }
}

/** Thrown for failures that print one line and exit 1 (no stack). */
export class ShotError extends Error {}

export type PlaywrightResolver = (cwd: string) => Playwright | null

export const isPlaywright = (mod: unknown): mod is Playwright => {
  const chromium = (mod as { chromium?: Record<string, unknown> } | null)?.chromium
  return (
    typeof chromium?.['launchServer'] === 'function' && typeof chromium['connect'] === 'function'
  )
}

const locate = (cwd: string): { found: { pw: Playwright; name: string }; dir: string } | null =>
  findPlaywright(cwd, (dir, name) => {
    try {
      const mod: unknown = createRequire(join(dir, 'package.json'))(name)
      return isPlaywright(mod) ? { pw: mod, name } : null
    } catch {
      return null // not installed under this name here: try the next
    }
  })

export const resolvePlaywright: PlaywrightResolver = (cwd) => locate(cwd)?.found.pw ?? null

/**
 * The line a failed launch leads with. A Playwright that resolved needs only its browser, installed
 * from the directory that holds it: an `add` would pin a second version.
 */
export function launchLine(cwd: string): string {
  const hit = locate(cwd)
  if (hit === null) return installLine(cwd)
  const { dir: home, found } = hit
  // `@playwright/test` brings the `playwright` bin; `playwright-core` has only its own.
  const bin = found.name === 'playwright-core' ? 'playwright-core' : 'playwright'
  const at = relative(cwd, home)
  const [where, cd] = at ? [` in ${at}`, `cd ${at} && `] : ['', '']
  return `basalt-ui shot found Playwright${where} but no browser launched: ${cd}${execCommand(home)} ${bin} install chromium`
}

const firstLine = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? ''

/** `kill()` bounded by a hang guard: a graceful stop can wedge under Bun. */
function killBounded(server: PwServer): Promise<unknown> {
  const guard = new Promise((resolve) => setTimeout(resolve, 10_000).unref())
  return Promise.race([server.kill().catch(() => undefined), guard])
}

/**
 * One Chrome for `fn` (bundled, then `chrome`), killed afterwards: `launchServer` + `connect` +
 * `kill()`, because a graceful `close()` hangs under Bun. `stops` receives this run's kill.
 */
export async function withBrowser<B extends PwBrowser, T>(
  pw: Playwright<B>,
  fn: (browser: B, channel: string) => Promise<T>,
  {
    channels = [undefined, 'chrome'],
    stops,
    install = installLine(process.cwd()),
    args = [],
  }: {
    channels?: readonly (string | undefined)[]
    stops?: (() => unknown)[]
    /** The install line a failed launch leads with. */
    install?: string
    /** Chrome switches after the pointer ones. */
    args?: readonly string[]
  } = {},
): Promise<T> {
  const chromiumSandbox = !process.env['CI']
  const failures: string[] = []
  for (const channel of channels) {
    let server: PwServer | undefined
    let browser: B
    try {
      server = await pw.chromium.launchServer({
        ...(channel && { channel }),
        chromiumSandbox,
        args: [...POINTER_ARGS, ...args],
      })
      browser = await pw.chromium.connect(server.wsEndpoint())
    } catch (error) {
      failures.push(`  ${channel ?? 'bundled chromium'}: ${firstLine(error)}`)
      if (server) await killBounded(server)
      continue
    }
    const live = server
    stops?.push(() => killBounded(live))
    try {
      return await fn(browser, channel ?? 'chromium')
    } finally {
      await killBounded(live)
    }
  }
  throw new ShotError([install, ...failures].join('\n'))
}
