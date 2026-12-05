/**
 * Two submit forms whose error lines come and go on blur, under their Save button:
 * a form-level schema over two fields, and a per-field schema on one URL field. Every value a
 * submit sends lands on `window.sent`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { useAppForm } from '../../../src/form'
import { Input } from '../../../src/ui/input'

declare global {
  interface Window {
    sent: string[]
  }
}
window.sent = []

const SESSION = z.object({
  domain: z.string().min(1, 'Enter the host.'),
  cookie: z.string().min(1, 'Paste the session cookie.'),
})

function SessionForm(): ReactElement {
  const form = useAppForm({
    defaultValues: { domain: '', cookie: '' },
    validators: { onDynamic: SESSION },
    onSubmit: () => {
      window.sent.push('session')
    },
  })
  return (
    <section data-testid="press-form" className="flex w-80 flex-col gap-3">
      <form.AppForm>
        <form.Form>
          <form.AppField name="domain">
            {(f) => <f.FormField label="Host">{(bind) => <Input {...bind} />}</f.FormField>}
          </form.AppField>
          <form.AppField name="cookie">
            {(f) => <f.FormField label="Cookie">{(bind) => <Input {...bind} />}</f.FormField>}
          </form.AppField>
          <form.Footer actions={[{ label: 'Save', primary: true }]} />
        </form.Form>
      </form.AppForm>
    </section>
  )
}

const URL_RULE = z.url('Enter a full URL.')

function UrlForm(): ReactElement {
  const form = useAppForm({
    defaultValues: { url: '' },
    onSubmit: () => {
      window.sent.push('url')
    },
  })
  return (
    <section data-testid="press-field" className="flex w-80 flex-col gap-3">
      <form.AppForm>
        <form.Form>
          <form.AppField name="url" validators={{ onDynamic: URL_RULE }}>
            {(f) => <f.FormField label="URL">{(bind) => <Input {...bind} />}</f.FormField>}
          </form.AppField>
          <form.Footer actions={[{ label: 'Fetch', primary: true }]} />
        </form.Form>
      </form.AppForm>
    </section>
  )
}

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(document.getElementById('root')!).render(
  <div className="flex flex-col gap-10 p-4">
    <SessionForm />
    <UrlForm />
  </div>,
)
