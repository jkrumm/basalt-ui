# Test runner spike: Vitest Browser Mode and Playwright's gallery against the layout tier

Winner: Vitest Browser Mode

Vitest ran ten layout files 32 % faster than today's tier (14.4 s against 21.3 s, warm) with the same tests, the same assertion calls and no flake. Three limits on that:

- **The margin over the 30 % bar is thin.** Four passes read 29.9, 33.5, 30.7 and 33.2 %.
- **The saving is one file.** `ui-date` takes half of today's run. On the other nine files Vitest is not faster than today.
- **The gain includes context reuse, not only the runner.** Both contenders reuse one browser context; today's harness opens a new one for each page. Today's tier with a reused context was not measured and could erase the margin.

The Playwright gallery is 24 % faster: under the bar.

| Runner                               | Cold s | Warm s | Flaky tests | Parity                                     | Mutation pairs |
| ------------------------------------ | ------ | ------ | ----------- | ------------------------------------------ | -------------- |
| Today (`bun test` + playwright-core) | 21.6   | 21.3   | 0           | 70 tests, 72 assertions                    | -              |
| Playwright gallery                   | 16.9   | 16.2   | 0           | 70 tests, 72 assertions, 10/10 files equal | 10/10          |
| Vitest Browser Mode                  | 14.4   | 14.4   | 0           | 70 tests, 72 assertions, 10/10 files equal | 10/10          |

Cold and warm are wall seconds for the whole command, over four passes of five consecutive runs each. Cold is the median of the four first runs (each after `rm -rf node_modules/.vite node_modules/.cache`, in a fresh process), warm the median of the 16 runs 2 to 5. Flake counts tests that passed in one run and failed in another.

## Where the time goes

Seconds inside test bodies, warm median over three of the passes:

| Runner              | `ui-date` (28 tests) | Other nine files (42 tests) |
| ------------------- | -------------------- | --------------------------- |
| Today               | 10.8                 | 8.2                         |
| Playwright gallery  | 6.8                  | 6.5                         |
| Vitest Browser Mode | 5.6                  | 8.1                         |

- Setup is not most of the gap. Today's run spends about 2 s outside its test bodies, the gallery 3 s, Vitest 1 s. Compiling one fixture's CSS takes about 0.2 s.
- Context reuse is the likely reason for the `ui-date` difference, not measured on its own.
- The gallery needs `reuseContext: true`, as its documentation configures it. Without it, three passes read 9 to 12 % faster than today.

So the verdict holds for these ten files. It does not predict the other 207: measure each batch before moving it.

## Parity

Tests and written `expect` calls per file, identical in all three. `bench.ts` compares the test names and counts the calls.

| File                 | Tests | Assertion calls |
| -------------------- | ----- | --------------- |
| static-tabs          | 3     | 9               |
| page-bar-tabs        | 4     | 8               |
| option-list          | 5     | 8               |
| ui-context-menu      | 8     | 13              |
| ui-date              | 28    | 16              |
| meter-links          | 1     | 6               |
| toast-shell          | 2     | 5               |
| remote-pad           | 2     | 1               |
| shell-slots          | 16    | 4               |
| kit-expr14-stat-card | 1     | 2               |

## Mutation pairs

One expected value changed per file, in each port. Green before, red with the change (that one test and no other), green again once reverted.

| File                 | Changed expectation                        | Gallery    | Vitest     |
| -------------------- | ------------------------------------------ | ---------- | ---------- |
| static-tabs          | panel name `"bun"` to `"npm"`              | red, green | red, green |
| page-bar-tabs        | 6 whole tabs to 7, at 1440                 | red, green | red, green |
| option-list          | filtered label `Lyon` to `Paris`           | red, green | red, green |
| ui-context-menu      | first item focused: true to false, at 1440 | red, green | red, green |
| ui-date              | trigger text `Nov 20` to `Nov 21`, at 1440 | red, green | red, green |
| meter-links          | first link `3 Running` to `4 Running`      | red, green | red, green |
| toast-shell          | desktop offset 16 to 18                    | red, green | red, green |
| remote-pad           | key gap 8 to 9, at 390                     | red, green | red, green |
| shell-slots          | every v3 selector gains an `x`             | red, green | red, green |
| kit-expr14-stat-card | figure starts with `Gate flakes`           | red, green | red, green |

## Setup each needs

|                              | Playwright gallery                                                                                    | Vitest Browser Mode                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Dev dependencies, exact pins | `@playwright/test` 1.66.0                                                                             | `vitest` 5.1.2, `@vitest/browser-playwright` 5.1.2, `playwright` 1.66.0                            |
| Own files                    | `playwright.config.ts`, `gallery.{html,tsx,vite.config.ts}`, a playground server, an empty `main.css` | `vitest.config.ts` with a middleware for the built playground, plus the gallery's page and stories |
| Ported test file             | `parts.spec.ts`, close to a copy: the same `Page` API                                                 | `parts.browser.test.tsx`, rewritten: in-page DOM reads, locator input                              |

### What the gallery needed

- A plugin that keeps the fixtures: they mount on import, and the package's `sideEffects` list lets the build drop them.
- `page-bar-tabs` is no story. It tests the built playground, which a second server serves as today's harness does.

### What Vitest needed

Browser Mode gives one document to a test file, and these fixtures carry different global CSS. So every test shows its story in an iframe of its own:

- Input goes through `page.frameLocator` and a `getByCss` locator. `userEvent.click` on an element inside the frame sent a click at 0,0.
- Vitest rewrites dynamic imports, so each frame gets a one-line `__vitest_browser_runner__` shim.
- Touch is emulated per test over CDP. The pointer and hover media queries follow; Playwright's `isMobile` is not set.
- `vi.setSystemTime` does not reach the frame, so `ui-date` replaces the frame's `Date`.
- One context serves the whole file and Vitest does not reset it, so the test clears storage itself. Playwright resets a reused context between tests (`resetForReuse`), and today's tier opens a new one.

## Method

- Mac mini, 12 cores, 32 GB, macOS 26.7, Node 26.15, Bun 1.4.5, each run in a factory test slot and timed inside it. Other work kept the load between 6 and 20; each pass ran the three runners back to back.
- One Chrome for all: the headless shell 1255 of the repo's playwright-core 1.65.1, set as `executablePath` for both contenders. Versions checked on npm on 2026-12-15.
- One worker everywhere. Parallel runs were not measured.
- Vitest serves React's development build; today's tier and the gallery build for production.

## Reproduce

The ports live on the branch `spike/test-runner` (draft pull request 2059, never merged), in `packages/basalt-ui/tests/layout-spike/`. After `bun install`, `make browser-shell` and the package and playground builds:

```sh
bun packages/basalt-ui/tests/layout-spike/bench.ts
```

One pass takes about 10 minutes and prints both tables. The last pass read today 20.6 / 21.1, gallery 16.9 / 16.1, Vitest 14.4 / 14.1 (cold / warm seconds).
