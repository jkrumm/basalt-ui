import type { ReactElement } from 'react'
import { SiteField, SiteForm, SiteSubmit } from '../../../src/static/form'

export function Parts(): ReactElement {
  return (
    <div style={{ padding: 16 }}>
      <SiteForm action="/subscribe">
        <SiteField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          invalidMessage="Error: enter your email address so that an answer can reach you."
        />
        <SiteField label="Subject" name="subject" autoComplete="off" error="Error: taken." />
        <SiteSubmit>Send</SiteSubmit>
      </SiteForm>
    </div>
  )
}
