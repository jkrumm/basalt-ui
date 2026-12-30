/** `basalt-ui/testing`: tooling for test files, never in an app bundle. Optional peer: `@axe-core/playwright` (`quality.axe` only). */

export { installDomShims } from './dom-shims'
export { settled } from './settled'
export { SLOTS } from './slots'
export { expectShellInvariants } from './shell-invariants'
export { quality } from './quality'
export { ux } from './ux'
export { pseudoBasaltMessages, pseudoMessages } from './pseudo-locale'
export { expectCatalog } from './expect-catalog'
export { defineStates, serveStates } from './states'
export type {
  ScreenState,
  ScreenStates,
  ServeStatesOptions,
  StateEvent,
  StateLocator,
  StateServer,
  UnansweredRequest,
} from './states'
export { checkState, writeStateIndex } from './check-state'
export type { CheckStateOptions, StateCheckPage, StateResult } from './check-state'
