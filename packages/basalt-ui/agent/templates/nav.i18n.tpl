/**
 * The app's ONE navigation declaration: `AppShell nav={NAV}` derives the rail, the section bar and the
 * breadcrumb from it. Keep it a LEAF module: it must never import `routeTree.gen` or
 * `routes/__root.tsx`, so palettes and redirects can import it without closing a cycle. Call
 * `defineNav` at module scope: link identity keys on these objects. A label is a `label(msg\`…\`)`: basalt
 * reads it where it draws, in the active language.
 *
 * Scaffold written by `basalt-ui init --locales` to `src/lib/nav.tsx`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { msg } from '@lingui/core/macro'
import { linkOptions } from '@tanstack/react-router'
import { defineNav } from 'basalt-ui/router'
import { label } from './i18n'

export const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: label(msg`Main`),
      items: [{ id: 'home', label: label(msg`Home`), link: linkOptions({ to: '/' }) }],
    },
  ],
})
