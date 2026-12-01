import { msg } from '@lingui/core/macro'
import { createFileRoute, useRouterState } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import {
  SettingsPage,
  settingsControls,
} from '../../../../../packages/basalt-ui/blocks/settings-page/SettingsPage'
import { label } from '../../demo/i18n'
import { useSettingsWords } from '../../demo/ref-words'
import { ACCENTS } from '../../lib/accents'

function RefSettingsRoute(): ReactElement {
  const hash = useRouterState({ select: (state) => state.location.hash })
  const words = useSettingsWords()
  return <SettingsPage hash={hash} accents={ACCENTS} words={words} />
}

export const Route = createFileRoute('/ref/settings')({
  staticData: { title: label(msg`Inventory settings`) },
  validateSearch: settingsControls.validateSearch,
  search: { middlewares: settingsControls.middlewares },
  component: RefSettingsRoute,
})
