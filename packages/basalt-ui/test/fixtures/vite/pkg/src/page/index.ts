import { createElement } from 'react'
import type { ReactNode } from 'react'

/** The miniature of `Prose`: the one element that carries the `.basalt-prose` class. */
export function Prose({ children }: { children: ReactNode }) {
  return createElement('div', { className: 'basalt-prose' }, children)
}
