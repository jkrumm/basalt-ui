# Testing a basalt-ui app

`basalt-ui/testing` is test-time tooling. Import it from test files and test preloads only; it never
belongs in an app bundle.

```ts
import { installDomShims, settled, SLOTS } from 'basalt-ui/testing'
```

## The kit

| Export              | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `installDomShims()` | Adds `ResizeObserver`, `IntersectionObserver`, `matchMedia`, `scrollTo`, `PointerEvent` and the Popover API (`showPopover`, `hidePopover`, `togglePopover`: no top layer, a shown popup stays in the accessibility tree) where jsdom or happy-dom lack them, and makes a DOM node inspect as one line (`<div id="seats">`), so a failed matcher does not print the React state behind it. Idempotent: a second call changes nothing. Throws under any other runtime. |
| `settled(options?)` | Resolves when the Base UI mount tick has passed and the router and query client you pass are idle.                                                                                                                                                                                                                                                                                                                                                                   |
| `SLOTS`             | Every `data-slot` each `ui/*` module renders. Select parts with it, never by class.                                                                                                                                                                                                                                                                                                                                                                                  |

The browser lane takes `quality` ([quality](quality.md)), `ux` ([ux](ux.md): focus return, quick edits, a failed write, 320 px, repeated visits), `expectShellInvariants`, and the pseudo-locale
below.

Call `installDomShims()` once, from the test preload, before the first render. Pass the router and
the client to `settled` when the test has them: `await settled({ router, queryClient })`. With no
options it is the mount tick alone.

## Rules the kit teaches

- **A popup needs `findBy*`.** Dialog, Popover, Select, Menu and Tooltip mount on a later frame, so
  `getBy*` right after the press finds nothing. Press, then `await screen.findByRole(...)`, then
  `await settled()` before asserting on what else changed.
- **A Tooltip needs `delay={0}`.** The default waits 600 ms of hover. A test that hovers and
  asserts passes `delay={0}` on the Tooltip (or fakes the wait, which `settled` does not).
- **`Select.Value` shows the raw value unless `items` is passed.** The `options` form of `Select`
  passes them; the parts form must give `Select` an `items` array, or the trigger reads `b`, not
  `Beta`.
- **An open modal makes the rest of the page inert.** A Dialog or Sheet sets `inert` on everything
  behind it, one paint after it opens. Testing Library's role queries do not read `inert`, so
  `getByRole('button', { name: 'Open' })` still finds the trigger: assert on the dialog, or `waitFor` an
  ancestor whose `inert` property is set (jsdom writes no attribute).
- **Geometry is a browser-lane assertion.** Neither jsdom nor happy-dom lays anything out: every
  rect is zero and a floating popup has no position. Overflow, placement, focus-not-obscured and
  print belong to the real-browser lane; a DOM test asserts structure, roles and state.
- **Press with the whole event sequence.** A trigger may open on pointer down and a Dialog opens on
  click. Fire `pointerDown`, `mouseDown`, `pointerUp`, `mouseUp` and `click` on the trigger.
- **A menu is a popover.** jsdom hides it until `installDomShims()` runs in the test preload.
- ScrollArea, Slider and virtual lists are not meaningfully testable in a DOM runner; test the
  state they feed, and check the rest in the browser.

## Interface tests: named states in a real browser

`basalt-ui shot` renders routes for a design round and compares nothing. A regression gate over
screens that need state (a lost connection, a half-filled form) is
[Playwright Test](https://playwright.dev/docs/test-snapshots) in the app: it owns the names, the
baselines, the threshold, the update mode and the clock, and basalt-ui adds the two checks it lacks.

- **A test page that mounts a state by name.** A second Vite entry renders the app with fixture
  ports (client, storage, clock, fetch) chosen by `?state=&locale=`. Nothing there opens a socket.
- **A case list.** One module of `{ feature, state, width, theme, locale }`; the test name and the
  PNG are `<feature>--<state>--<width>--<theme>[--<locale>]`. `--grep` selects a part of it.
- **Baselines.** `snapshotPathTemplate: '{testDir}/baselines/{arg}{ext}'`, compare with
  `toHaveScreenshot` and its `threshold` or `maxDiffPixels`, rewrite with `--update-snapshots`.
- **Two runs, the same bytes.** `page.clock.setFixedTime` and `reducedMotion: 'reduce'` before
  `goto`, `animations: 'disabled'` and `caret: 'hide'` on the shot, a fixed `deviceScaleFactor`,
  `locale` and `timezoneId`. Fonts differ between hosts, so take and compare baselines in one pinned
  Playwright image.

```ts
// test/ui/states.ui.ts
import { expect, test } from '@playwright/test'
import { quality } from 'basalt-ui/testing'
import { CASES } from './cases'

for (const { feature, state, width, theme, locale } of CASES) {
  const name = [feature, state, width, theme, ...(locale === 'en' ? [] : [locale])].join('--')
  test(name, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.clock.setFixedTime(new Date('2026-01-15T10:00:00Z'))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await quality.setScheme(page, theme)
    await page.goto(`/test/ui/?state=${feature}--${state}&locale=${locale}`)
    await page.getByTestId(`${state}-ready`).waitFor()
    await expect(page).toHaveScreenshot(`${name}.png`, { animations: 'disabled', caret: 'hide' })
    await quality.textOverflow(page, { allow: ['[data-testid="room-title"]'] })
  })
}
```

`quality.textOverflow` fails on text that is ellipsised, clipped, wider than its box or off the
screen, and on a placeholder wider than its field, and names each by `data-testid`. List a cut you
want in `allow`. A box that scrolls sideways is never a finding, and inside a scroller (the shell's
own page is one) the screen edge is not either: `quality.overflow` holds the document.

**The pseudo-locale** shows a clipped label and a literal no catalogue holds before a translator
does. The test page loads it instead of a language when `locale` is `pseudo`:

```tsx
import { i18n } from '@lingui/core'
import { BasaltProvider } from 'basalt-ui'
import { pseudoBasaltMessages, pseudoMessages } from 'basalt-ui/testing'

i18n.load('en', pseudoMessages(en, de)) // your compiled catalogues
i18n.activate('en')
const root = (
  <BasaltProvider messages={pseudoBasaltMessages()}>
    <App />
  </BasaltProvider>
)
```

## One test, two runners

The kit's own tests run under happy-dom (the plain `bun test`) and under jsdom. A process holds one
DOM, so the jsdom run is a second `bun test` started with a config that preloads jsdom instead of
happy-dom: `bun --config=<your bunfig> test <files>` (`bun test -c` does not take a config).

## Vitest

The parts lane runs under vitest with the `jsdom` environment (`npm install -D vitest jsdom`).
`installDomShims()` in `setupFiles` is all the kit needs: a Dialog opens from its trigger, `findByRole` and `settled()` resolve, and
`SLOTS` selects the content.

```ts
// vitest.config.ts
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'], // keeps the pages lane's Playwright specs out
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    globals: true,
    css: false,
    server: { deps: { inline: [/basalt-ui/] } },
  },
})
```

```ts
// test/setup.ts
import { installDomShims } from 'basalt-ui/testing'

installDomShims()
```

- No happy-dom registrator is needed: jsdom comes from the environment, and `installDomShims` recognises it.
- With `globals: true` Testing Library unmounts after each test; without it add `afterEach(cleanup)`.
- `server.deps.inline` lets vite, not node, load basalt-ui, so an import whose graph reaches a CSS module (`Facts` from `basalt-ui/page`: the barrel loads `retry-button.module.css`) does not fail with `Unknown file extension ".css"`; `css: false` stops vite from processing the stylesheet.

## Server rendering

The repo runs an internal hydration harness over `tokens` and the root subpath: `vite build --ssr`,
`renderToString` in a process with no DOM, then `hydrateRoot` in jsdom, failing on any recoverable
error or `console.error`. A positive control (`Math.random()` in a value) must raise
`Hydration failed`, so a harness that passes everything cannot go unnoticed. It is not exported; it
becomes a public `expectHydrates` when the first consumer calls it.

The law it holds every path to: no `Date.now()`, `Math.random()`, `window`, `localStorage`,
`matchMedia`, `navigator.language` or measured size in render. `locale` and `timeZone` are props
that read the same on both sides, and `lang` is written in an effect.
