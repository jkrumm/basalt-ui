---
name: SiteCodeBlock
use when: 'an article shows source a reader will paste, or a page''s one action is to copy a prompt or a command'
never when: 'the code streams in from a model (use `CodeBlock` from `basalt-ui/content`)'
instead: [CodeBlock]
subpath: basalt-ui/static
peers: [react]
slots: [code-block]
---

# SiteCodeBlock

A code block with a copy button, or with `action`, a labelled filled button under the block. Highlighting stays with the host's toolchain: pass the `<pre>`
it rendered as `children`, and the prose sheet styles it by element. The button is plain
markup; `siteScript()` copies the block's text, flips the glyph for a moment and announces
`copiedLabel`, in the button's own text too when it is the `action`. Without the script the block stays selectable.

## Signature

```ts
SiteCodeBlock({ children, copyLabel, copiedLabel, scrollLabel, action, caption, variant, className, ...rest }: SiteCodeBlockProps): ReactElement
  children: ReactNode  // The block itself: a `<pre>` your toolchain rendered (Astro's Shiki, an MDX `pre`), or plain text
  copyLabel: string  // The icon copy button's accessible name ("Copy code")
  action?: string  // The label of a filled button under the block that copies it ("Copy the prompt"): the page's one action, always visible
  copiedLabel: string  // Announced once the copy succeeded ("Copied")
  caption?: ReactNode  // A caption above the block: a file name, a language
  scrollLabel?: string  // The accessible name of a block wider than its frame: `siteScript()` puts such a `pre` in the tab order, so the keyboard can scroll it
  variant?: "plain" | "file" | "terminal" | "diff"  // What the block shows
  className?: string
```

`SiteCodeBlockProps` import from `basalt-ui/static`: `import type { SiteCodeBlockProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteCodeBlock copyLabel="Copy code" copiedLabel="Copied"><pre><code>bun add basalt-ui</code></pre></SiteCodeBlock>
```

## Example

```tsx
A prompt as the page's one action
<SiteCodeBlock copyLabel="Copy" copiedLabel="Copied" action="Copy the prompt"><pre>Set up basalt-ui here</pre></SiteCodeBlock>
```
