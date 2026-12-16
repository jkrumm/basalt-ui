import { OneTimeCode } from 'basalt-ui/ui/one-time-code'
import type { ReactElement } from 'react'

export function Demo(): ReactElement {
  return <OneTimeCode aria-label="Verification code" length={6} defaultValue="48" />
}
