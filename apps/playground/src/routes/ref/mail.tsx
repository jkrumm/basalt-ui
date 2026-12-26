import { msg } from '@lingui/core/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'
import { navTarget } from 'basalt-ui/router'
import type { ReactElement } from 'react'
import { Mailbox, mailControls } from '../../../../../packages/basalt-ui/blocks/mailbox/Mailbox'
import { label } from '../../demo/i18n'
import { TODAY } from '../../demo/ref-inventory'
import { useMailboxWords } from '../../demo/ref-words'
import { mailQuery } from '../../queries/ref-mail'
import { unwired } from '../../demo/unwired'

let sampleUrl: string | undefined

/** Every sample attachment opens the same one-line text, made on the first link drawn. */
function sampleAttachmentHref(): string {
  sampleUrl ??= URL.createObjectURL(
    new Blob(['This is a sample attachment of the demo.\n'], { type: 'text/plain' }),
  )
  return sampleUrl
}

function MailRoute(): ReactElement {
  const query = shotState(useQuery(mailQuery))
  const words = useMailboxWords()
  return (
    <Mailbox
      conversations={query}
      now={TODAY}
      supplierHref={(supplierId) =>
        navTarget(linkOptions({ to: '/ref/suppliers/$id', params: { id: supplierId } }))
      }
      onSend={unwired}
      attachmentHref={sampleAttachmentHref}
      words={words}
    />
  )
}

export const Route = createFileRoute('/ref/mail')({
  staticData: { title: label(msg`Mail`) },
  validateSearch: mailControls.validateSearch,
  search: { middlewares: mailControls.middlewares },
  component: MailRoute,
})
