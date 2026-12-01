import { msg } from '@lingui/core/macro'
import { createFileRoute } from '@tanstack/react-router'
import { label } from '../demo/i18n'
import { RegisterPage } from '../auth/register-page'

/** Outside the shell (`__root.tsx` draws the auth paths bare). */
export const Route = createFileRoute('/register')({
  staticData: { title: label(msg`Register`) },
  component: RegisterPage,
})
