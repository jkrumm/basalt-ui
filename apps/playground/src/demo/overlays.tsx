/**
 * The playground's overlays, opened by key from anywhere: `OVERLAYS.open('deploy:steps', { deploy })`.
 * `language` is the settings menu's Language entry: the five languages under their own names.
 * `<OverlayHost overlays={OVERLAYS} />` sits once in `routes/__root.tsx`; a key or a payload that is
 * not declared here does not compile.
 */
import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { StepRail } from 'basalt-ui/cards'
import { FormField } from 'basalt-ui/controls'
import { defineOverlays } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import type { ReactElement } from 'react'
import { LANGUAGES, localeStore } from './i18n'
import { stepsOf } from './deploys'
import { unwired } from './unwired'
import type { Deploy } from './deploys'

/** The reader's language, checked; a pick writes `localeStore` and every page's built-in words follow. */
function LanguageChoice(): ReactElement {
  const { t } = useLingui()
  return (
    <FormField id="language-choice" label={t`Language`} control={localeStore}>
      {(bind) => <RadioGroup {...bind} aria-label={t`Language`} options={LANGUAGES} />}
    </FormField>
  )
}

function DeploySteps({ deploy }: { deploy: Deploy }): ReactElement {
  const { t } = useLingui()
  const { service, version } = deploy
  return <StepRail label={t`Steps of ${service} ${version}`} steps={stepsOf(deploy, t)} />
}

function RollbackActions({ deploy, close }: { deploy: Deploy; close: () => void }): ReactElement {
  const { t } = useLingui()
  const { service, version } = deploy
  return (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" onClick={close}>
        {t`Keep ${version}`}
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          close()
          unwired()
        }}
      >
        {t`Roll back ${service}`}
      </Button>
    </div>
  )
}

// basalt reads an overlay's title and description as plain strings when it renders the overlay, so
// each is a getter: the active language is read then, not at module load.
export const OVERLAYS = defineOverlays({
  language: {
    get title() {
      return i18n._(msg`Language`)
    },
    get description() {
      return i18n._(
        msg`The package's words, dates and numbers follow it; the playground's own words are still English.`,
      )
    },
    size: 'sm',
    render: () => <LanguageChoice />,
  },
  'deploy:steps': {
    get title() {
      return i18n._(msg`Deploy steps`)
    },
    present: 'sheet',
    render: ({ deploy }: { deploy: Deploy }) => <DeploySteps deploy={deploy} />,
  },
  'deploy:rollback': {
    get title() {
      return i18n._(msg`Roll back this deploy?`)
    },
    get description() {
      return i18n._(
        msg`The previous version takes the traffic again; you can deploy this one later.`,
      )
    },
    size: 'sm',
    render: ({ deploy }: { deploy: Deploy }, api) => (
      <RollbackActions deploy={deploy} close={api.close} />
    ),
  },
})
