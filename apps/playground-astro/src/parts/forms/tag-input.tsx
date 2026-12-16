import { TagInput } from 'basalt-ui/ui/tag-input'
import type { ReactElement } from 'react'

export function Demo(): ReactElement {
  return (
    <TagInput
      aria-label="Invitees"
      defaultValue={['ada@example.com', 'alan@example.com']}
      validate={(tag) => (tag.includes('@') ? undefined : 'Not an email')}
      inputMode="email"
    />
  )
}
