/**
 * The playground's overlays, opened by key from anywhere: `OVERLAYS.open('deploy:steps', { deploy })`.
 * `language` is the settings menu's Language entry: the five languages under their own names.
 * `<OverlayHost overlays={OVERLAYS} />` sits once in `routes/__root.tsx`; a key or a payload that is
 * not declared here does not compile.
 */
import { StepRail } from 'basalt-ui/cards'
import { FormField } from 'basalt-ui/controls'
import { defineOverlays } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import type { ReactElement } from 'react'
import { LANGUAGES, localeStore } from './i18n'
import { stepsOf } from './deploys'
import type { Deploy } from './deploys'

/** The reader's language, checked; a pick writes `localeStore` and every page's built-in words follow. */
function LanguageChoice(): ReactElement {
  return (
    <FormField id="language-choice" label="Language" control={localeStore}>
      {(bind) => <RadioGroup {...bind} aria-label="Language" options={LANGUAGES} />}
    </FormField>
  )
}

export const OVERLAYS = defineOverlays({
  language: {
    title: 'Language',
    description:
      "The package's words, dates and numbers follow it; the playground's own words are still English.",
    size: 'sm',
    render: () => <LanguageChoice />,
  },
  'deploy:steps': {
    title: 'Deploy steps',
    present: 'sheet',
    render: ({ deploy }: { deploy: Deploy }) => (
      <StepRail label={`Steps of ${deploy.service} ${deploy.version}`} steps={stepsOf(deploy)} />
    ),
  },
  'deploy:rollback': {
    title: 'Roll back this deploy?',
    description: 'The previous version takes the traffic again; you can deploy this one later.',
    size: 'sm',
    render: ({ deploy }: { deploy: Deploy }, api) => (
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={api.close}>
          Keep {deploy.version}
        </Button>
        <Button variant="danger" onClick={api.close}>
          Roll back {deploy.service}
        </Button>
      </div>
    ),
  },
})
