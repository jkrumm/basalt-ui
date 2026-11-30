/** `basalt-ui/router` — the v3 router bridge and the app's root `BasaltProvider`. Peers: `@tanstack/react-router` (optional). */

export { defineNav } from './nav/define-nav'
export { defineControls } from './controls/define'
export type { Controls, FieldHandle, SearchOf } from './controls/define'
export type { ControlHandle } from '../core/ports'
export type { PushField } from '../page/contract'
export { field } from './controls/field'
export type { RangeValue } from './controls/codec'
export { navTarget } from './nav-target'
export { routerDefaults } from './defaults'
export { BasaltProvider } from '../core/provider'
export type { NavBadges, NavColumnId, NavConfig } from './nav/types'
export type { NavBadge } from '../page/contract'
export { recordAt, usePeek } from './peek'
// A form with a Save action on a route: leaving or closing the tab asks while it is dirty.
export { useUnsavedGuard } from './unsaved-guard'
export type { LeaveGuard } from '../core/leave-guard'
export type { DockedState, PeekKinds, PeekState } from './peek'
