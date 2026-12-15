/**
 * What the two ports share: the harness's viewports (its engine imports `bun:test`, so they are copied), the
 * one Chrome all three runners use and the ports' fixed URLs.
 */
export type Viewport = { readonly name: string; readonly width: number; readonly height: number }

export const PHONE: Viewport = { name: 'iPhone 14', width: 390, height: 844 }
export const PHONE_SMALL: Viewport = { name: 'iPhone SE', width: 320, height: 568 }
export const TABLET_768: Viewport = { name: 'sm exactly', width: 768, height: 720 }
export const DESKTOP_1440: Viewport = { name: 'expanded', width: 1440, height: 900 }

export const GALLERY_PORT = 4791
export const PLAYGROUND_PORT = 4792
