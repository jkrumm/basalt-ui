/**
 * The panel core through the public entries, as an app's own panel presentation uses it: a 400 px
 * panel in a 1280 px viewport.
 */
import { describe, expect, test } from 'bun:test'
import { SIZE_CLASSES } from '../tokens'
import { asideDockQuery, resolveAsideDocking, widthStore } from './index'

const VIEWPORT = 1280
const PANEL = 400
const RAIL = 48

/** What `matchMedia` answers for a `min-width` query in a viewport this wide, at 16 px to the em. */
const matches = (query: string): boolean =>
  VIEWPORT >= Number(/min-width: ([\d.]+)em/.exec(query)?.[1]) * 16

const resolve = (navbarWidth: number) =>
  resolveAsideDocking({
    claimed: true,
    folded: false,
    sizeClass: VIEWPORT >= SIZE_CLASSES.expanded ? 'expanded' : 'medium',
    roomToDock: matches(asideDockQuery({ navbarWidth, asideWidth: PANEL })),
    asideWidth: PANEL,
    asideRailWidth: RAIL,
  })

describe('the panel core', () => {
  test('1280 px, 400 px panel, 56 px navigation: it docks at its width', () => {
    expect(resolve(56)).toEqual({ docks: true, overlay: false, width: PANEL })
  })

  test('1280 px, 400 px panel, 240 px sidebar: it overlays and reserves its rail', () => {
    expect(resolve(240)).toEqual({ docks: false, overlay: true, width: RAIL })
  })

  test('a width store keeps what a panel was dragged to', () => {
    const store = widthStore('panel-core-test')
    expect(store.get()).toBeNull()
    store.set(PANEL)
    expect(widthStore('panel-core-test').get()).toBe(PANEL)
    store.reset()
  })
})
