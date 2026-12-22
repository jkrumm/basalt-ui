import { CopyButton } from 'basalt-ui/ui/copy-button'
import type { ReactElement } from 'react'

export function Demo(): ReactElement {
  return (
    <CopyButton value="bun add basalt-ui" label="install command" showLabel variant="secondary" />
  )
}
