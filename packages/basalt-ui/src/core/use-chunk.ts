import { createElement, lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import type { ComponentType, ReactNode } from 'react'

export type Chunk<T> = {
  /** Asks for the module, once; a failed fetch is asked again by the next call. */
  load: () => Promise<void>
  watch: (watcher: () => void) => () => void
  read: () => T | undefined
}

/** A module that is a chunk of its own, shared by every part that wants it. */
export function chunk<T>(importer: () => Promise<T>): Chunk<T> {
  let module: T | undefined
  let asked: Promise<void> | undefined
  const watchers = new Set<() => void>()
  const fetched = async (): Promise<void> => {
    try {
      module = await importer()
    } catch (error) {
      asked = undefined
      throw error
    }
    for (const watcher of watchers) watcher()
  }
  return {
    load: () => (asked ??= fetched()),
    watch: (watcher) => {
      watchers.add(watcher)
      return () => void watchers.delete(watcher)
    },
    read: () => module,
  }
}

const absent = (): undefined => undefined

/**
 * The chunk's module, asked for after the first paint once it is `wanted`; `undefined` until it has
 * arrived and on the server. Not `React.lazy`, whose Suspense fallback holds a resolved chunk back
 * for 300 ms, and a fetch that fails leaves the part's place empty instead of taking the screen to an
 * error boundary: the rejection stays unhandled, for the app's error reporting.
 */
export function useChunk<T>({ load, watch, read }: Chunk<T>, wanted: boolean): T | undefined {
  const module = useSyncExternalStore<T | undefined>(watch, read, absent)
  useEffect(() => {
    if (wanted) void load()
  }, [load, wanted])
  return module
}

/**
 * A part in a chunk of its own that the server draws too: a streamed render waits for it, the
 * browser shows `box` (an element, or one drawn from the part's props) until it has arrived. A failed fetch is reported and leaves `box` in place,
 * and the next render asks again, where `React.lazy` alone would throw for the whole session.
 */
export function lazyPart<P extends object>(
  load: () => Promise<ComponentType<P>>,
  box: ReactNode | ((props: P) => ReactNode),
): ComponentType<P> {
  const boxOf = (props: P): ReactNode => (typeof box === 'function' ? box(props) : box)
  const make = (): ComponentType<P> =>
    lazy(() =>
      load().then(
        (part) => ({ default: part }),
        (error: unknown) => {
          Part = make()
          globalThis.reportError?.(error)
          return { default: boxOf }
        },
      ),
    )
  let Part = make()
  return (props) => createElement(Suspense, { fallback: boxOf(props) }, createElement(Part, props))
}
