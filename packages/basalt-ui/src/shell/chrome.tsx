/**
 * The window chrome: what `AppShell chrome="native-overlay"` changes and what a page can read of it.
 *
 * `native-overlay` is a frameless desktop window whose title bar is drawn by the web page (Tauri 2
 * `TitleBarStyle::Overlay`): the header is 52 tall, the first 80 px of it belong to the window's
 * own buttons, and the header is the drag region. Host code stays the consumer's: the window
 * config, the traffic-light position and the menu are Rust.
 */
import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import type { PageHost } from '../core/ports'
import { PageHostContext } from '../page/page'
import type { ShellChrome, WindowChrome } from './contract'

/** The header's height under `native-overlay`, in px. */
export const NATIVE_HEADER_PX = 52
/** The space the window's own buttons take at the header's lead edge on macOS, in px. */
export const NATIVE_LEAD_INSET_PX = 80

const WEB: WindowChrome = { chrome: 'web', leadInset: 0 }
const NATIVE: WindowChrome = { chrome: 'native-overlay', leadInset: NATIVE_LEAD_INSET_PX }

const ChromeContext = createContext<WindowChrome>(WEB)

/** The frame description for a `chrome` value. Stable identity, so a context consumer never re-renders for it. */
export function windowChrome(chrome: ShellChrome): WindowChrome {
  return chrome === 'native-overlay' ? NATIVE : WEB
}

/** Marks a link that leaves the app (a new tab or another origin): the one that keeps a pointer in a native window. */
function markExternalLink(event: Event): void {
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null
  if (link === null) return
  const url = new URL(link.getAttribute('href') ?? '', document.baseURI)
  // Protocol and host, not `origin`: a desktop shell's own scheme (`tauri:`) has an opaque origin.
  const leaves =
    link.getAttribute('target') === '_blank' ||
    url.protocol !== window.location.protocol ||
    url.host !== window.location.host
  link.toggleAttribute('data-window-external', leaves)
}

/** While mounted under `native-overlay`, the document is a native window: the cursor and scrollbar rules key on it. */
function useNativeDocument(chrome: ShellChrome): void {
  useIsomorphicLayoutEffect(() => {
    if (chrome !== 'native-overlay') return
    const root = document.documentElement
    root.dataset['window'] = 'native'
    document.addEventListener('pointerover', markExternalLink, true)
    return () => {
      delete root.dataset['window']
      document.removeEventListener('pointerover', markExternalLink, true)
    }
  }, [chrome])
}

/**
 * The shell's outermost provider: the page host, and the chrome every part of the shell reads, the
 * header's controls and actions included.
 */
export function ChromeHost({
  chrome,
  host,
  children,
}: {
  chrome: ShellChrome
  host: PageHost
  children: ReactNode
}): ReactElement {
  useNativeDocument(chrome)
  return (
    <PageHostContext value={host}>
      <ChromeContext value={windowChrome(chrome)}>{children}</ChromeContext>
    </PageHostContext>
  )
}

/**
 * Writes the header row onto the shell root: `--basalt-shell-header-h` (the grid's header row), inline,
 * because the root's own classes declare it and an inline value is the one that wins whatever layer those
 * classes sit in. `native-overlay` also sets `data-chrome` on the root; base.css reads it for
 * `--basalt-chrome-lead-inset`, which is 80 px there and 0 while the host sets `data-window-fullscreen`
 * (the window's buttons are gone in full screen). `web` removes both.
 */
function applyChrome(root: HTMLElement | null, chrome: ShellChrome): void {
  if (root === null) return
  if (chrome === 'native-overlay') {
    root.style.setProperty('--basalt-shell-header-h', `${NATIVE_HEADER_PX}px`)
    root.dataset['chrome'] = chrome
    return
  }
  root.style.removeProperty('--basalt-shell-header-h')
  delete root.dataset['chrome']
}

/**
 * `data-window-active="false"` on the shell root while the native window is not the one in front. A focus
 * that moved into a frame of this page still counts: `document.hasFocus()` is the answer, not the event.
 */
function useWindowActivity(root: RefObject<HTMLElement | null>, chrome: ShellChrome): void {
  useEffect(() => {
    const el = root.current
    if (chrome !== 'native-overlay' || el === null) return
    const sync = (): void => {
      if (document.hasFocus()) delete el.dataset['windowActive']
      else el.dataset['windowActive'] = 'false'
    }
    sync()
    window.addEventListener('focus', sync)
    window.addEventListener('blur', sync)
    return () => {
      delete el.dataset['windowActive']
      window.removeEventListener('focus', sync)
      window.removeEventListener('blur', sync)
    }
  }, [root, chrome])
}

/** The shell root's ref callback with the chrome geometry applied after the host's own attach. */
export function useChromeRoot(
  attach: (el: HTMLDivElement | null) => void,
  chrome: ShellChrome,
): (el: HTMLDivElement | null) => void {
  const root = useRef<HTMLDivElement | null>(null)
  useWindowActivity(root, chrome)
  return useCallback(
    (el: HTMLDivElement | null) => {
      root.current = el
      attach(el)
      applyChrome(el, chrome)
    },
    [attach, chrome],
  )
}

/**
 * The header under `native-overlay`: the whole bar drags (the `data-tauri-drag-region="deep"` on the
 * element is what Tauri reads; `app-region` is the same intent for Electron and WebKit) and every
 * interactive child opts out, so a click on a button is a click.
 */
export const NATIVE_HEADER =
  'select-none [-webkit-app-region:drag] [app-region:drag] [&_:is(button,a,input,select,textarea,[role=button],[tabindex])]:[-webkit-app-region:no-drag] [&_:is(button,a,input,select,textarea,[role=button],[tabindex])]:[app-region:no-drag]'

/** The brand zone gives the window buttons' strip its width back, keeping room for the rail toggle when collapsed. */
export const NATIVE_BRAND =
  'md:w-[max(calc(var(--basalt-shell-rail-w)-var(--basalt-chrome-lead-inset)),--spacing(10))]'

/** The strip at the header's lead edge that the window's own buttons cover. */
export function Titlebar(): ReactElement {
  return (
    <span
      data-slot="shell-titlebar"
      aria-hidden="true"
      className="h-full w-(--basalt-chrome-lead-inset) shrink-0"
    />
  )
}

/**
 * The window chrome of the shell this component sits in: `chrome` and `leadInset`, the px at the
 * header's lead edge that the window's own buttons cover (0 on the web). Read it to keep your own
 * header content out of that strip. Outside an `AppShell` it reads `web`.
 *
 * @useWhen a component placed in the header or over its corner must clear the native window buttons
 * @neverWhen the layout can use `var(--basalt-chrome-lead-inset)` in CSS instead
 * @instead AppShell
 *
 * @example
 * const { leadInset } = useWindowChrome()
 * <div style={{ paddingInlineStart: leadInset }}>…</div>
 */
export function useWindowChrome(): WindowChrome {
  return useContext(ChromeContext)
}
