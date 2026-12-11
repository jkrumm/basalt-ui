---
name: SiteSection
use when: 'a landing page needs a section no pattern part draws (a full-width table, a tour, an agent setup, a close)'
never when: 'one of the pattern parts draws it (`SiteSplit` for a claim and a picture, `SiteBento` for tiles)'
instead: [SiteSplit, SiteBento]
subpath: basalt-ui/static
peers: [react]
slots: [site-section]
---

# SiteSection

A section of your own under the shared heading: the `h2` and standfirst the landing blocks use, then
the body at the page frame's full width. The block is its own container, so `@` variants inside it
resolve against it.

## Signature

```ts
SiteSection({ title, description, id, children, className, }: SiteSectionProps): ReactElement
  title: ReactNode  // The section's `h2`: the claim
  description?: ReactNode  // The paragraph under the title
  id?: string  // The section's anchor, for a link from the header or the hero
  children: ReactNode  // The body, at the frame's full width: a table island, a tab set, a code block, your own markup
  className?: string
```

## Example

```tsx
<SiteSection id="start" title="Start with one prompt" description="Paste it into your agent.">
  <SiteCodeBlock copyLabel="Copy" copiedLabel="Copied"><pre>Set up basalt-ui here</pre></SiteCodeBlock>
</SiteSection>
```
