---
name: SIZE_CLASSES
use when: 'a panel presentation of your own resolves a class from a width outside React'
never when: 'a component needs the current class (`useSizeClass`) or page content lays out by width (a container tier)'
instead: [useSizeClass]
subpath: basalt-ui/tokens
peers: []
slots: []
---

# SIZE_CLASSES

The viewport classes, each by its minimum width in px: shell chrome only (bottom bar, rail,
sidebar, aside docking).

## Signature

```ts
SIZE_CLASSES: { compact: 0, medium: 840, expanded: 1200 }
```
