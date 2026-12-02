/**
 * Sign in: a username and a password, a forgotten-password path that ends in a sent state, and the
 * demo's one login. Fields name their autofill token, check on blur and again on submit; the stub's
 * refusal reaches the form through `toSubmitErrors`.
 */
import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { useNavigate, Link } from '@tanstack/react-router'
import { toSubmitErrors } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { Alert } from 'basalt-ui/ui/alert'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { PasswordInput } from 'basalt-ui/ui/password-input'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { AuthLayout } from './layout'
import { DEMO_LOGIN, requestReset, signIn } from './stub'

type View = { kind: 'sign-in' } | { kind: 'forgot' } | { kind: 'sent'; email: string }

type Translate = ReturnType<typeof useLingui>['t']

const usernameRule = (t: Translate) => z.string().min(1, t(msg`Enter your username.`))
const passwordRule = (t: Translate) => z.string().min(1, t(msg`Enter your password.`))
const emailRule = (t: Translate) => z.email(t(msg`Enter a full address, like ada@example.com.`))

function SignInForm({ onForgot }: { onForgot: () => void }): ReactElement {
  const { t } = useLingui()
  const navigate = useNavigate()
  const demoUser = DEMO_LOGIN.username
  const demoPassword = DEMO_LOGIN.password
  const form = useAppForm({
    defaultValues: { username: '', password: '' },
    validators: { onSubmitAsync: toSubmitErrors(signIn) },
    onSubmit: () => {
      void navigate({ to: '/' })
    },
  })
  return (
    <form.AppForm>
      <form.Form className="flex flex-col gap-4">
        <Alert tone="neutral" title={t`Demo account`}>
          <Trans>
            Sign in with {demoUser} and {demoPassword}.
          </Trans>
        </Alert>
        <form.AppField name="username" validators={{ onDynamic: usernameRule(t) }}>
          {(f) => (
            <f.FormField label={t`Username`} required>
              {(bind) => (
                <Input {...bind} autoComplete="username" autoCapitalize="none" spellCheck={false} />
              )}
            </f.FormField>
          )}
        </form.AppField>
        <form.AppField name="password" validators={{ onDynamic: passwordRule(t) }}>
          {(f) => (
            <f.FormField label={t`Password`} required>
              {(bind) => <PasswordInput {...bind} autoComplete="current-password" />}
            </f.FormField>
          )}
        </form.AppField>
        <Button variant="ghost" size="sm" className="self-start" onClick={onForgot}>
          <Trans>Forgot your password?</Trans>
        </Button>
        <form.Footer actions={[{ label: t`Sign in`, primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

function ForgotForm({
  onSent,
  onBack,
}: {
  onSent: (email: string) => void
  onBack: () => void
}): ReactElement {
  const { t } = useLingui()
  const form = useAppForm({
    defaultValues: { email: '' },
    validators: { onSubmitAsync: toSubmitErrors(requestReset) },
    onSubmit: ({ value }) => {
      onSent(value.email)
    },
  })
  return (
    <form.AppForm>
      <form.Form className="flex flex-col gap-4">
        <form.AppField name="email" validators={{ onDynamic: emailRule(t) }}>
          {(f) => (
            <f.FormField
              label={t`Email`}
              description={t`We send a link that sets a new password.`}
              required
            >
              {(bind) => (
                <Input
                  {...bind}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  spellCheck={false}
                />
              )}
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer
          actions={[
            { label: t`Back to sign in`, onClick: onBack },
            { label: t`Send reset link`, primary: true },
          ]}
        />
      </form.Form>
    </form.AppForm>
  )
}

export function SignInPage(): ReactElement {
  const { t } = useLingui()
  const [view, setView] = useState<View>({ kind: 'sign-in' })
  const back = (): void => {
    setView({ kind: 'sign-in' })
  }
  const sentTo = view.kind === 'sent' ? view.email : ''
  return (
    <AuthLayout
      title={view.kind === 'sign-in' ? t`Sign in` : t`Reset your password`}
      area="sign-in"
      below={
        <>
          <Trans>No account?</Trans>
          <Button variant="ghost" size="sm" render={<Link to="/register" />}>
            <Trans>Register</Trans>
          </Button>
        </>
      }
    >
      {view.kind === 'sign-in' && (
        <SignInForm
          onForgot={() => {
            setView({ kind: 'forgot' })
          }}
        />
      )}
      {view.kind === 'forgot' && (
        <ForgotForm
          onSent={(email) => {
            setView({ kind: 'sent', email })
          }}
          onBack={back}
        />
      )}
      {view.kind === 'sent' && (
        <div className="flex flex-col gap-4">
          <Alert tone="good" title={t`Check your inbox`}>
            <Trans>If an account exists for {sentTo}, a reset link is on its way.</Trans>
          </Alert>
          <Button variant="secondary" onClick={back}>
            <Trans>Back to sign in</Trans>
          </Button>
        </div>
      )}
    </AuthLayout>
  )
}
