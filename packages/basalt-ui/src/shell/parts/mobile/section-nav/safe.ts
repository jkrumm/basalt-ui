/**
 * The four safe-area insets as custom properties, each the larger of the device's `env()` inset and
 * `--basalt-shell-safe-*` on an ancestor (0 unless set). The layout tests set `--basalt-shell-safe-bottom` on
 * `<html>` to stand in for a home indicator, which a headless browser never has. Put `SAFE` on the
 * shell root and on every portalled popup: a portal does not inherit the root's properties.
 */
export const SAFE =
  '[--basalt-phone-safe-t:max(env(safe-area-inset-top),var(--basalt-shell-safe-top,0px))] [--basalt-phone-safe-r:max(env(safe-area-inset-right),var(--basalt-shell-safe-right,0px))] [--basalt-phone-safe-b:max(env(safe-area-inset-bottom),var(--basalt-shell-safe-bottom,0px))] [--basalt-phone-safe-l:max(env(safe-area-inset-left),var(--basalt-shell-safe-left,0px))]'
