# Mounting a third-party editor

Use this when a part of the app is an editor or canvas that draws its own surface and DOM, such as Excalidraw.
basalt-ui ships no whiteboard part. The sibling package `basalt-ui-draw` mounts Excalidraw in basalt's look and does
every step below for it.

## Steps

1. Declare the directory and the editor's class prefix in `.basalt/manifest.json`:

```json
{
  "profile": "app",
  "version": "3.0.0",
  "bespoke": ["src/features/draw"],
  "classPrefixes": ["excalidraw"]
}
```

2. Run `basalt-ui sync`.
3. Keep all the editor's code and its stylesheet import inside that directory.
4. Read every color from `useResolvedTokens()`, never a literal.
5. Import the editor lazily with `React.lazy`, so its bundle stays out of the first paint.

## What still runs in the directory

A `bespoke` directory turns off the surface bans and the shadow shape. Every other rule still runs there:
`color-literal`, `inert-control`, `native-title`, `fixed-color`, `dark-fork` and a raw `<button>`.
A stylesheet may declare its own `--color-*`, `--radius-*` and `--font-*` names. The linter does not scope them, so declare them on the editor's own selector,
never `:root` or `@theme`. A `--basalt-*` declaration is still refused.

## Not a basalt part

The editor itself is not a basalt part. basalt-ui does not wrap, theme or isolate its styles; `basalt-ui-draw` does.
