import { msg } from '@lingui/core/macro'
import { createFileRoute } from '@tanstack/react-router'
import { label } from '../demo/i18n'
import { SignInPage } from '../auth/sign-in-page'

/** Outside the shell (`__root.tsx` draws the auth paths bare). */
export const Route = createFileRoute('/sign-in')({
  staticData: { title: label(msg`Sign in`) },
  component: SignInPage,
})
