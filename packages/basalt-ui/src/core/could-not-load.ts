import { createContext } from 'react'

/**
 * The title of the host region a `QueryState` sits in (`Section` sets it), so the error default
 * names it — "Could not load practice record" — instead of the bare "Could not load". An explicit
 * `errorTitle` still wins; outside any host it is `undefined` and nothing changes. The named text is
 * `common.couldNotLoad` in `core/messages/common`, which lowercases a plain first word.
 */
export const HostTitleContext = createContext<string | undefined>(undefined)
