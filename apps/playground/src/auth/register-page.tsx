/**
 * Register: a name, an email and a new password. The stub accepts every valid entry except the
 * demo's own address, which comes back as a field error under Email.
 */
import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { Link, useNavigate } from '@tanstack/react-router'
import { toSubmitErrors } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { PasswordInput } from 'basalt-ui/ui/password-input'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { AuthLayout } from './layout'
import { register } from './stub'

type Translate = ReturnType<typeof useLingui>['t']

const nameRule = (t: Translate) => z.string().min(2, t(msg`Use at least 2 characters.`))
const emailRule = (t: Translate) => z.email(t(msg`Enter a full address, like ada@example.com.`))
const passwordRule = (t: Translate) => z.string().min(8, t(msg`Use at least 8 characters.`))

function RegisterForm(): ReactElement {
  const { t } = useLingui()
  const navigate = useNavigate()
  const form = useAppForm({
    defaultValues: { name: '', email: '', password: '' },
    validators: { onSubmitAsync: toSubmitErrors(register) },
    onSubmit: () => {
      void navigate({ to: '/' })
    },
  })
  return (
    <form.AppForm>
      <form.Form className="flex flex-col gap-4">
        <form.AppField name="name" validators={{ onDynamic: nameRule(t) }}>
          {(f) => (
            <f.FormField label={t`Name`} required>
              {(bind) => <Input {...bind} autoComplete="name" />}
            </f.FormField>
          )}
        </form.AppField>
        <form.AppField name="email" validators={{ onDynamic: emailRule(t) }}>
          {(f) => (
            <f.FormField
              label={t`Email`}
              description={t`Try demo@example.com to see a server error.`}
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
        <form.AppField name="password" validators={{ onDynamic: passwordRule(t) }}>
          {(f) => (
            <f.FormField label={t`Password`} description={t`At least 8 characters.`} required>
              {(bind) => <PasswordInput {...bind} autoComplete="new-password" />}
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer actions={[{ label: t`Create account`, primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

export function RegisterPage(): ReactElement {
  const { t } = useLingui()
  return (
    <AuthLayout
      title={t`Create your account`}
      area="register"
      below={
        <>
          <Trans>Already registered?</Trans>
          <Button variant="ghost" size="sm" render={<Link to="/sign-in" />}>
            <Trans>Sign in</Trans>
          </Button>
        </>
      }
    >
      <RegisterForm />
    </AuthLayout>
  )
}
