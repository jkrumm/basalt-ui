import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { DiffView } from 'basalt-ui/diff'
import { Page, Section } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import {
  PATCH_BINARY,
  PATCH_CONFIG,
  PATCH_EMPTY,
  PATCH_RENAME,
  PATCH_TOTAL,
} from '../../demo/diff-patches'
import { label } from '../../demo/i18n'

function DiffRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-diff">
      <Section title={t`A change in code`}>
        <DiffView patch={PATCH_TOTAL} layout="split" />
      </Section>
      <Section title={t`A change in configuration`}>
        <DiffView patch={PATCH_CONFIG} />
      </Section>
      <Section title={t`Files without lines to show`}>
        <div className="flex flex-col gap-3">
          <DiffView patch={PATCH_BINARY} />
          <DiffView patch={PATCH_RENAME} />
          <DiffView patch={PATCH_EMPTY} />
        </div>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/diff')({
  staticData: { title: label(msg`Changed files`) },
  component: DiffRoute,
})
