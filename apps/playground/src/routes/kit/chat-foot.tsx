import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Composer } from 'basalt-ui/ai'
import { FormField } from 'basalt-ui/controls'
import { notify } from 'basalt-ui'
import { ConnectionIndicator, Page, Section } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { Segmented } from 'basalt-ui/ui/segmented'
import type { ReactElement } from 'react'
import { useSpecimen } from './forms/-specimen'

/**
 * A chat's foot: the writing box, the toast that stands centred above it (`__root` places the one
 * `ToastHost` there for this route), filter chips and a connection sign with acts.
 */
function ChatFootRoute(): ReactElement {
  const { t } = useLingui()
  const states = useSpecimen<string[]>(['work'])
  const acts = [
    { label: t`Read again`, run: () => notify('success', { message: t`Read again` }) },
    { label: t`Load the page again`, run: () => window.location.reload() },
  ]
  return (
    <Page fill>
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex flex-1 flex-col gap-6 p-4">
          <Section
            title={t`Filter chips`}
            summary={t`Loose toggles with a count each; one or several chosen, and they wrap.`}
          >
            <FormField label={t`State`} field={states}>
              {(bind) => (
                <Segmented
                  {...bind}
                  variant="chips"
                  multiple
                  aria-label={t`State`}
                  options={[
                    { value: 'work', label: t`At work`, count: 8 },
                    { value: 'asks', label: t`Asks you`, count: 2 },
                    { value: 'waits', label: t`Waits`, count: 3 },
                    { value: 'done', label: t`Done`, count: 41 },
                  ]}
                />
              )}
            </FormField>
          </Section>
          <Section title={t`Connection`} summary={t`The sign offers what can be done about it.`}>
            <div className="flex">
              <ConnectionIndicator
                connection={{ state: 'polling', stream: 'retrying', online: true, reachable: true }}
                acts={acts}
              />
            </div>
          </Section>
          <Section title={t`Toast`} summary={t`Centred, above the writing box.`}>
            <div className="flex">
              <Button
                variant="secondary"
                onClick={() => notify('success', { message: t`Sent`, undo: { revert: () => {} } })}
              >
                {t`Show a toast`}
              </Button>
            </div>
          </Section>
        </div>
        <div className="p-4">
          <Composer aria-label={t`Message`} placeholder={t`Write a message`} onSend={() => {}} />
        </div>
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/kit/chat-foot')({ component: ChatFootRoute })
