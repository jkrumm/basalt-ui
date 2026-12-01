/**
 * What every layout file of one `bun test` process shares: one Chrome, and one build of each fixture entry. A process
 * runs dozens of files one after another, and each used to launch a Chrome and bundle the same fixture again (187 boots
 * and 64 s of a full run's 2258 s, 2026-12-01). A file still ends with no page of its own: `closeLayoutSuite` closes
 * every context. This module is a preload of the suite's bunfig, so its `afterAll` runs once, after the last file.
 */
import { rm } from 'node:fs/promises'
import { afterAll } from 'bun:test'
import { chromium } from 'playwright-core'
import type { Browser, BrowserServer, LaunchOptions } from 'playwright-core'

type Chrome = { browser: Browser; server: BrowserServer }

let chrome: Promise<Chrome> | null = null
const fixtures = new Map<string, Promise<string>>()

async function launch(options: LaunchOptions): Promise<Chrome> {
  // `launchServer` + `connect` instead of `launch`: a plain `Browser` exposes no process handle,
  // and Google Chrome's graceful `close()` has been observed to never resolve on this host (a
  // 30 s hook budget expired with every assertion green). `BrowserServer.kill()` ends the
  // process in ~20 ms and leaves no orphan to slow the next launch.
  const server = await chromium.launchServer(options)
  return { server, browser: await chromium.connect(server.wsEndpoint()) }
}

/** The process's Chrome, launched on first use and again if it died (Bun kills it as a dangling process after a timeout). */
export async function sharedChrome(options: LaunchOptions): Promise<Browser> {
  const current = await chrome?.catch(() => null)
  if (current?.browser.isConnected()) return current.browser
  await current?.server.kill()
  chrome = launch(options)
  return (await chrome).browser
}

/** The directory `build` filled for `entry`, built once per process; a failed build is tried again by the next file. */
export function carriedFixture(entry: string, build: () => Promise<string>): Promise<string> {
  const known = fixtures.get(entry)
  if (known !== undefined) return known
  const fresh = build()
  fixtures.set(entry, fresh)
  fresh.catch(() => fixtures.delete(entry))
  return fresh
}

afterAll(async () => {
  const current = await chrome?.catch(() => null)
  chrome = null
  await current?.server.kill()
  for (const dir of fixtures.values()) {
    const path = await dir.catch(() => null)
    if (path !== null) await rm(path, { recursive: true, force: true })
  }
  fixtures.clear()
})
