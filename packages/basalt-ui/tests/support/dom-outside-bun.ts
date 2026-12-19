/**
 * A DOM for a unit test run outside `bun test` (`bunx vitest run <file>`), where the bunfig
 * preload (`tests/setup/dom.ts`) does not run. Import it first, before Testing Library, which reads
 * `document` as it loads. Under `bun test` the preload has registered the DOM and this does nothing.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { installDomShims } from '../../src/testing/dom-shims'

if (typeof document === 'undefined') {
  GlobalRegistrator.register()
  installDomShims()
}
