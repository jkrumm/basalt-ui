/**
 * One stable anchor component per nav item. A fresh component per render is a new component TYPE to
 * React, which unmounts the `<a>` and drops the focus of the link the user just activated, so the
 * anchor is built once per item OBJECT (a `WeakMap`, not keyed on id and not per render). That is
 * why `defineNav` belongs at module scope. Nothing per-render is closed over; the resolver's verdict
 * arrives as the `aria-current` prop.
 *
 * No JSX in this folder: the element is built with `createElement`.
 */
import { createElement } from 'react'
import type { ComponentPropsWithRef, ForwardedRef, ReactElement } from 'react'
import { useLinkProps } from '@tanstack/react-router'
import type { UseLinkPropsOptions } from '@tanstack/react-router'
import type { AnyNavLink } from './types'

export type NavAnchor = (props: ComponentPropsWithRef<'a'>) => ReactElement

const anchors = new WeakMap<object, NavAnchor>()

/** The anchor reads only the item's `link`, so any read shape that carries it is accepted. */
export function navAnchor(item: { readonly link?: AnyNavLink }): NavAnchor {
  // Keyed on the link object: an item whose labels are read per locale is a copy that shares it,
  // so a language switch keeps the anchor (and the focus on it).
  const key = item.link ?? item
  const cached = anchors.get(key)
  if (cached) return cached
  // The resolver is the only authority on `aria-current`. A `Link` writes its own over every prop
  // when its target matches the URL, which a parent linking where its child does would do beside
  // the child, so the anchor takes the router's props and writes the resolver's verdict over them.
  const Anchor: NavAnchor = ({ ref, 'aria-current': current, ...props }) => {
    const linkProps = useLinkProps(
      {
        ...item.link,
        activeOptions: { exact: true },
        ...props,
      } as UseLinkPropsOptions,
      ref as ForwardedRef<Element>,
    )
    return createElement('a', { ...linkProps, 'aria-current': current })
  }
  anchors.set(key, Anchor)
  return Anchor
}
