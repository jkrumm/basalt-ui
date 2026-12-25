/**
 * `debounce` — trailing-edge debounce with an optional `maxWait`, and `useDebouncedCallback`, its
 * React binding. The hook flushes a pending call on unmount instead of dropping it, so a draft
 * typed just before navigation still lands. Each call notes the page it was made on (`lendPage`),
 * so a URL store can drop a draft whose reader has moved to another one (`draftLeftPage`).
 */
import { useEffect, useRef, useState } from 'react'

export type DebounceOptions = {
  /** Longest delay between the first un-flushed call and the invocation, however busy the input. */
  maxWait?: number
}

export type Debounced<A extends unknown[]> = {
  call(...a: A): void
  /** Runs the pending call now, if any. */
  flush(): void
  /** Drops the pending call. */
  cancel(): void
  pending(): boolean
}

/** What a draft reads off a router: the page on screen and the one a navigation is heading for. */
type Address = { readonly pathname: string }
type Page = {
  readonly state: { readonly location: Address; readonly resolvedLocation?: Address | undefined }
}
type Origin = ReadonlyMap<Page, string>

const lent: Page[] = []
/** The origin of the draft being run; `null` outside one, so a direct write is never judged. */
let running: Origin | null = null

/** Makes a router's page known to every later `call`; returns the release. */
export function lendPage(router: Page): () => void {
  lent.push(router)
  return () => void lent.splice(lent.indexOf(router), 1)
}

/** Whether the write now running is a draft typed on another pathname than `router` is heading for. */
export function draftLeftPage(router: Page): boolean {
  const from = running?.get(router)
  return from !== undefined && from !== router.state.location.pathname
}

export function debounce<A extends unknown[]>(
  fn: (...a: A) => void,
  ms: number,
  o?: DebounceOptions,
): Debounced<A> {
  let args: A | null = null
  let origin: Origin = new Map()
  let trailing: ReturnType<typeof setTimeout> | null = null
  let ceiling: ReturnType<typeof setTimeout> | null = null

  const clear = (): void => {
    if (trailing !== null) clearTimeout(trailing)
    if (ceiling !== null) clearTimeout(ceiling)
    trailing = null
    ceiling = null
  }

  const flush = (): void => {
    clear()
    if (args === null) return
    const pending = args
    args = null
    const before = running
    running = origin
    try {
      fn(...pending)
    } finally {
      running = before
    }
  }

  return {
    call(...a) {
      args = a
      // The page on screen: `location` already names the next one while it still loads.
      origin = new Map(
        lent.map((page) => [page, (page.state.resolvedLocation ?? page.state.location).pathname]),
      )
      if (trailing !== null) clearTimeout(trailing)
      trailing = setTimeout(flush, ms)
      if (o?.maxWait !== undefined && ceiling === null) ceiling = setTimeout(flush, o.maxWait)
    },
    flush,
    cancel() {
      clear()
      args = null
    },
    pending: () => args !== null,
  }
}

/**
 * A debounced callback that is stable across renders and always runs the latest `fn`. The pending
 * call is flushed on unmount. `ms` and `maxWait` are read at the first render.
 */
export function useDebouncedCallback<A extends unknown[]>(
  fn: (...a: A) => void,
  ms: number,
  o?: DebounceOptions,
): Debounced<A> {
  const latest = useRef(fn)
  useEffect(() => {
    latest.current = fn
  })
  // oxlint-disable-next-line react/refs -- `latest` is read when the timer fires, never during render
  const [control] = useState(() => debounce((...a: A) => latest.current(...a), ms, o))

  useEffect(() => () => control.flush(), [control])
  return control
}
