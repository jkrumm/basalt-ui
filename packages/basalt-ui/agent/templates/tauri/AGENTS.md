# Desktop shell: rules

Faults a browser test does not see, each one found in a real WKWebView app.

## Route transitions

A Tauri window on WebKit runs none (`routerDefaults` turns them off): WKWebView keeps the snapshots of every
animated view transition, about 9 MiB per route change. Don't turn `defaultViewTransition` back on, and
call no `startViewTransition` per screen.

## Arrival motion

The starter has none: with one, graphics memory grew on every visit, also off `Element.animate`. Where the
app adds one, run it from JavaScript, with `onUpdate` on the motion element, never through
`Element.animate`: WKWebView keeps every removed screen that ran one. `motion` uses `Element.animate`
for `opacity` and `transform` unless the element has `onUpdate`.

## Memory

A headless browser stays flat where WKWebView grows, so measure the real app after a change to routes,
animation or anything that mounts per screen: `bash src-tauri/memory-visits.sh`, on a logged-in Mac. It
fails above 100 MiB of growth between visit 5 and visit 30.

## Focus

Closing any overlay (dialog, sheet, menu, popover) returns focus to what opened it. A control removed
while it has focus hands focus on to another one, never to `body`.

## Narrow window

Every control stays reachable at the minimum window width (`min_inner_size` in `src/window.rs`, 720): no
sideways scroll, nothing covered.

## Test

`e2e/tauri.spec.ts` holds focus, width, DOM growth and `Element.animate` in the Playwright lane. Add each
new overlay and route to what it covers.
