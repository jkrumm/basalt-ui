---
name: RemotePad
use when: 'the page drives a device or a cursor key by key: a TV, a player, a camera mount'
never when: 'the actions have no spatial or remote layout (use Button in a row or a Toolbar)'
instead: [Button, Toolbar]
subpath: basalt-ui/ui/remote-pad
peers: []
slots: [remote-pad]
---

# RemotePad

A remote control: a D-pad (up, left, select, right, down) over rows of keys, with one `onKey`
handler. It sends and shows nothing else: a key is never busy, so three taps are three presses,
and what became of a command belongs to the page. Arrows repeat while held; another key repeats
with `repeat`.

## Props

### `RemotePad`

```ts
RemotePad<K extends string = string>({ dpad, rows, onKey, disabled, size, "aria-label": name, className, }: RemotePadProps<K>): ReactElement
  dpad: Readonly<Record<RemoteDirection, RemoteKey<K>>>  // The D-pad cluster
  rows?: readonly (readonly RemoteKey<K>[])[]  // Rows of keys under the D-pad (back, home, play; volume); a row splits its width evenly
  onKey: (key: K) => void  // One press of any key, repeats included
  disabled?: boolean
  size?: "key" | "default"  // `key` draws the phone remote: arrows 64 px square, a round 80 px select, row keys 56 px high with an iconed key's word under its icon
  aria-label: string
  className?: string  // Layout only (`max-w-xs`)
```

## `remotePadVariants`

Part `remote-pad`.

No variant axes.

## Slots

- `remote-pad`
