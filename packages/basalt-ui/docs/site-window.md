---
name: SiteWindow
use when: 'a landing page or a guide shows the product as it looks on a desktop'
never when: 'the shot is of a phone (use `SitePhoneFrame`)'
instead: [SitePhoneFrame]
subpath: basalt-ui/static
peers: [react]
slots: [site-window]
---

# SiteWindow

A flat, frontal window around a product shot: the card surface with its hairline and, with a
`title` or a `toolbar`, a bar above the content. No drop shadow, no tilt and no drawn hardware.

## Signature

```ts
SiteWindow({ children, variant, title, toolbar, crop, className, }: SiteWindowProps): ReactElement
  children: ReactNode  // The product: a picture or an island, as wide as the frame
  variant?: "app" | "browser"  // `app` (default): the title at the start of the bar
  title?: ReactNode  // The bar's text: a view's name, or the address of a `browser` frame
  toolbar?: ReactNode  // The bar's end: a segmented switch, a link, a status
  crop?: boolean  // Fades the bottom edge out, for a shot that goes on below what the page shows
  className?: string  // On the frame: a width, margins, a grid area
```

## Example

```tsx
<SiteWindow variant="browser" title="example.com/dashboard" crop>
  <img src="/dashboard.png" alt="The dashboard" />
</SiteWindow>
```
