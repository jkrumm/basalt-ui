---
name: SitePhoneFrame
use when: 'a landing page or a guide shows the product as it looks on a phone'
never when: 'the content is a part of the page itself, not a picture of the product (use `SiteFeature`)'
instead: [SiteFeature]
subpath: basalt-ui/static
peers: [react]
slots: [site-phone-frame]
---

# SitePhoneFrame

A flat phone around a product shot: a body on the card surface and a screen on the canvas, each with
the hairline. The screen is 390px wide, narrower where its box is, and as tall as its content, with a
band above and below that keeps the content clear of the round corners. `flush` leaves the screen to
the child, which draws its own edge inside the one bezel. No hardware is drawn.

## Signature

```ts
SitePhoneFrame({ children, flush, className }: SitePhoneFrameProps): ReactElement
  children: ReactNode  // The screen's content: a picture or an island of the product, laid out 390px wide
  flush?: boolean  // The child is the screen: no inner frame and no band above or below, so a child that draws its own edge (a border and a radius, 2.25rem sits concentric with the body) shows in one bezel
  className?: string  // On the body: another width (`w-fit` hugs content that has its own), margins, a grid area
```

## Example

```tsx
<SitePhoneFrame><img src="/room-phone.png" alt="A planning room on a phone" /></SitePhoneFrame>
```

## Example

```tsx
<SitePhoneFrame flush><img className="rounded-[2.25rem] border" src="/room-phone.png" alt="A planning room on a phone" /></SitePhoneFrame>
```
