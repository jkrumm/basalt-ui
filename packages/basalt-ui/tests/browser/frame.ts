/**
 * The story frame of the Vitest tier: Browser Mode gives one document to a test file, and the fixtures carry different
 * global sheets, so every test shows its story (or the built playground) in a frame of its own.
 */
import { vi } from 'vitest'
import { cdp, page } from 'vitest/browser'
import type { Viewport } from './shared'

export type Win = Window &
  typeof globalThis & {
    mount?: (params: { story: string; props?: Record<string, unknown> }) => Promise<void>
  }
export type Frame = { win: Win; doc: Document }

async function touch(enabled: boolean): Promise<void> {
  await (cdp() as unknown as { send: (method: string, params: object) => Promise<void> }).send(
    'Emulation.setTouchEmulationEnabled',
    enabled ? { enabled, maxTouchPoints: 5 } : { enabled },
  )
}

/** A page has nothing to tab into beyond itself: this stands for the browser's own stop beside the frame. */
function edge(): HTMLElement {
  const stop = document.createElement('span')
  stop.tabIndex = 0
  stop.dataset['storyEdge'] = ''
  return stop
}

/**
 * Chrome keeps the documents of removed frames until it chooses to collect: one renderer grew to 5.3 GiB over the
 * 115 files (2026-12-17). The launch passes `--js-flags=--expose-gc` (vitest.config.ts) and every tenth close collects.
 */
const COLLECT_EVERY = 10
let closes = 0

/** Removes the frames of the last test and what its documents stored. */
export function closeFrames(): void {
  for (const node of document.querySelectorAll('[data-testid="story"], [data-story-edge]'))
    node.remove()
  localStorage.clear()
  sessionStorage.clear()
  closes += 1
  if (closes % COLLECT_EVERY === 0) (window as Window & { gc?: () => void }).gc?.()
}

export async function openFrame(viewport: Viewport, url: string, coarse: boolean): Promise<Frame> {
  await page.viewport(viewport.width, viewport.height)
  await touch(coarse)
  const frame = document.createElement('iframe')
  frame.name = 'story'
  frame.dataset['testid'] = 'story'
  frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0'
  document.body.style.margin = '0'
  // Shift+Tab off the first control and Tab back lands on it again, as on a page.
  document.body.append(edge(), frame, edge())
  await new Promise((resolve) => {
    frame.addEventListener('load', resolve, { once: true })
    frame.src = url
  })
  return { win: frame.contentWindow as Win, doc: frame.contentDocument! }
}

/** Mounts one gallery story in a frame that shows `gallery.html`. */
export async function mountStory(
  { win }: Frame,
  id: string,
  props?: Record<string, unknown>,
): Promise<void> {
  const mount = await vi.waitUntil(() => win.mount)
  // Vitest rewrites every dynamic import its server serves to go through this runner object.
  Object.assign(win, {
    __vitest_browser_runner__: { wrapDynamicImport: (go: () => unknown) => go() },
  })
  await mount({ story: id, ...(props && { props }) })
}
