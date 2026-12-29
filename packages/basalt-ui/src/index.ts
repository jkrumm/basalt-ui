/**
 * basalt-ui root barrel — the state seams only. The token/chart layer is published under
 * `basalt-ui/tokens` and `basalt-ui/charts`, NOT re-exported here, so a tokens/charts-only consumer
 * pulls in no UI library. One import path per symbol: `docs/v3/ARCHITECTURE.md` § 4.
 */

export {
  persisted,
  type Persisted,
  type PersistedOptions,
  type PersistedSchema,
} from './core/persisted'
export { notify, type NotificationPayload } from './core/notify'
export {
  externalField,
  type PlainStore,
  type StateFieldOptions,
  type StateStore,
} from './core/external-field'
export type { ControlHandle, StorageLike } from './core/ports'
export { useControl, type ValueHandle } from './core/use-control'

// The app's root provider and the two writers of the reader's choices on `<html>`. `basalt-ui/router`
// re-exports the same `BasaltProvider` beside `routerDefaults`, the entry `init` writes.
export { BasaltProvider } from './core/provider'
export type { BasaltProviderProps, LiveBinding } from './core/provider'
export { IntlScope } from './core/provider-props'
export type { BasaltIntlProps } from './core/provider-props'
export { setScheme } from './core/scheme'
export type { Scheme } from './core/scheme'
export { setAppearance } from './core/appearance'
export type {
  Appearance,
  AppearanceChange,
  AppearanceDensity,
  AppearanceFrame,
} from './core/appearance'
export { useResolvedTokens } from './core/use-resolved-tokens'
export type { ResolvedTokens, TokenRole } from './core/resolved-tokens'

// The ports every subpath's props name: a router-free part takes a `LinkHref`, an icon, a
// field another store owns, a detail host and a drag source through these, never through `core/*`.
export type {
  Box,
  BoxSlot,
  DetailEntry,
  DetailHost,
  DragData,
  DragEdge,
  DragLike,
  FieldLike,
  IconComponent,
  ExternalHref,
  ExternalUrl,
  InAppUrl,
  LinkComponent,
  LinkHref,
  NavTarget,
  RecordSequence,
} from './core/ports'
export { externalHref, inAppHref } from './core/href'

// Class composition and the typed custom-property `style`, the two helpers a page needs beside the parts.
export { cn, vars } from './core/cn'
export type { CustomProperty } from './core/cn'

// The one action shape: a row's menu, a card's menu, the bulk bar, the palette and a chord.
export type { Action } from './core/action'
// A record's actions bound to it, for a place that takes acts on no record (the palette's first group).
export { bindActions } from './core/standard-actions'
// A label an app writes may be a function of the locale; parts read it with the provider's locale.
export type { LazyLabel } from './core/label'

// The palette's record types, for a parts app that cannot import `basalt-ui/shell`. Type-only: no shell code joins its bundle.
export type {
  PaletteActions,
  PaletteGroup,
  PaletteResult,
  PaletteRow,
  PaletteSource,
} from './shell/commands/palette-types'

export type {
  Channel,
  ChannelOptions,
  ChannelState,
  Delivered,
  Envelope,
  Scheduler,
  Transport,
  Wire,
} from './core/channel'
export { useNow } from './core/use-now'
export { createFormat, useFormat } from './core/format'
export type { BasaltMessages, CalendarDate, Format, Msg, NumberOptions } from './core/format'

// The one augmentable seam: `declare module 'basalt-ui' { interface BasaltRegister { … } }` only
// merges when the entry exports the interface. `v2-surface.md` marks it `delete` (no consumer
// *names* it), but every typed registry (commands, overlays, notifications) resolves through it —
// augmentation is not an import, so the consumer count missed it.
export type { BasaltRegister } from './register'
