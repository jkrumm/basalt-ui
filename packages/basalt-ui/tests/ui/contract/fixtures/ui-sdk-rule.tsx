import { Separator } from '@ui-sdk/react/separator'
import type { ReactElement } from 'react'

/** A part on UI SDK under basalt's own name: UI SDK writes `data-slot="separator"`. */
export const uiSdkRuleParts = { 'ui-sdk-rule': 'separator' } as const

export function UiSdkRule(): ReactElement {
  return <Separator data-name="ui-sdk-rule" />
}
