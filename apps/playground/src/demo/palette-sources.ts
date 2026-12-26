/**
 * palette-sources.ts: the playground's search for the app's one `CommandPalette`. Pages of
 * `all-pages.ts` are found by title (the palette already lists the rail's). Suppliers are searched by name, city, country and contact after a small fake latency that honors
 * the abort signal, the way a request would.
 */
import { i18n } from '@lingui/core'
import { t } from '@lingui/core/macro'
import { linkOptions } from '@tanstack/react-router'
import { navTarget } from 'basalt-ui/router'
import type { PaletteSource } from 'basalt-ui/shell'
import { ALL_PAGES } from './all-pages'
import { SUPPLIERS } from './ref-inventory'

const LATENCY_MS = 120

/** Resolves after the latency, or rejects with the signal's reason when it aborts first. */
function delay(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const timer = setTimeout(resolve, LATENCY_MS)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })
}

const SUPPLIER_SOURCE: PaletteSource = {
  id: 'suppliers',
  // A getter: the palette reads the group heading when it draws, in the reader's language.
  get label() {
    return t`Suppliers`
  },
  search: async (query, signal) => {
    await delay(signal)
    const needle = query.toLowerCase()
    return SUPPLIERS.filter((s) =>
      [s.name, s.city, s.country, s.contact].some((field) => field.toLowerCase().includes(needle)),
    ).map((s) => ({
      id: s.id,
      title: s.name,
      kind: t`Supplier`,
      detail: `${s.city}, ${s.country}`,
      to: navTarget(linkOptions({ to: '/ref/suppliers/$id', params: { id: s.id } })),
    }))
  },
}

const PAGE_SOURCE: PaletteSource = {
  id: 'pages',
  get label() {
    return t`All pages`
  },
  search: async (query) => {
    const needle = query.toLowerCase()
    return ALL_PAGES.flatMap((group) =>
      group.pages.map((page) => ({
        id: `${group.heading.id}:${page.title.id}`,
        title: i18n._(page.title),
        kind: t`Page`,
        detail: i18n._(group.heading),
        to: page.href,
      })),
    ).filter((page) => page.title.toLowerCase().includes(needle))
  },
}

/** Hoisted: a fresh array per render would restart nothing, but the palette reads it by identity. */
export const PALETTE_SOURCES: readonly PaletteSource[] = [PAGE_SOURCE, SUPPLIER_SOURCE]
