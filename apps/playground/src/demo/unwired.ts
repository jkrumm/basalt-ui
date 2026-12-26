import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { notify } from 'basalt-ui'

/** A control with no store behind it says so: the demo draws it, but nothing happens. */
export function unwired(): void {
  notify('info', { message: i18n._(msg`Sample page: this action does nothing`) })
}
