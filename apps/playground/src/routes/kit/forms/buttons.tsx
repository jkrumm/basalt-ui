import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Page, Section } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { ButtonGroup } from 'basalt-ui/ui/control-group'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from 'basalt-ui/ui/menu'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { label } from '../../../demo/i18n'
import { ZOOM_LEVEL } from '../../../demo/untranslated'
import { Arrow, Chevron, Download, More, Plus, Trash, later } from './-specimen'

const VARIANTS = ['primary', 'secondary', 'ghost', 'danger'] as const
const LABEL = {
  primary: msg`Deploy`,
  secondary: msg`Preview`,
  ghost: msg`Cancel`,
  danger: msg`Delete`,
} as const
const SIZES = [
  { size: 'md', label: msg`Medium` },
  { size: 'sm', label: msg`Small` },
] as const

/** A captioned row of buttons; the caption names what the row varies. */
function Row({ caption, children }: { caption: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-xs text-muted-foreground">{caption}</p>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

function Stack({ children }: { children: ReactNode }): ReactElement {
  return <div className="flex flex-col gap-6">{children}</div>
}

/** A save that takes 1.5 seconds: the button reads busy while it runs. */
function LiveLoading(): ReactElement {
  const { t } = useLingui()
  const [saving, setSaving] = useState(false)
  return (
    <Button
      variant="primary"
      loading={saving}
      onClick={() => {
        setSaving(true)
        void later(1500).then(() => {
          setSaving(false)
        })
      }}
    >
      {saving ? t`Saving` : t`Save, then wait`}
    </Button>
  )
}

/**
 * Buttons: four boxed variants and the quiet one in two sizes, an icon before or after the label or alone, disabled and
 * loading, and the menu button the kit composes from `Menu` and `Button`. The kit ships no split button.
 */
function ButtonsRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-forms-buttons">
      <Section
        title={t`Variants and sizes`}
        summary={t`One primary per surface; danger for what cannot be undone.`}
      >
        <Stack>
          {SIZES.map(({ size, label }) => (
            <Row key={size} caption={t(label)}>
              {VARIANTS.map((variant) => (
                <Button key={variant} variant={variant} size={size}>
                  {t(LABEL[variant])}
                </Button>
              ))}
            </Row>
          ))}
          <Row caption={t`Quiet: frame on hover, focus`}>
            <Button variant="quiet">{t`Undo`}</Button>
            <Button variant="quiet" size="sm">
              {t`Undo`}
            </Button>
          </Row>
        </Stack>
      </Section>
      <Section
        title={t`Icons`}
        summary={t`Before the label for the verb, after it for where it goes.`}
      >
        <Stack>
          <Row caption={t`Icon before the label`}>
            <Button variant="primary">
              <Plus />
              {t`New service`}
            </Button>
            <Button>
              <Download />
              {t`Export`}
            </Button>
            <Button variant="danger">
              <Trash />
              {t`Delete`}
            </Button>
            <Button size="sm">
              <Plus />
              {t`Add row`}
            </Button>
          </Row>
          <Row caption={t`Icon after the label`}>
            <Button variant="primary">
              {t`Continue`}
              <Arrow />
            </Button>
            <Button variant="ghost">
              {t`Open the run`}
              <Arrow />
            </Button>
            <Button size="sm" variant="ghost">
              {t`Details`}
              <Arrow />
            </Button>
          </Row>
          <Row caption={t`Icon alone, named by aria-label: medium, then small`}>
            {VARIANTS.map((variant) => (
              <Button
                key={variant}
                variant={variant}
                shape="icon"
                aria-label={t`${t(LABEL[variant])} (icon)`}
              >
                {variant === 'danger' ? <Trash /> : <Plus />}
              </Button>
            ))}
            {VARIANTS.map((variant) => (
              <Button
                key={`${variant}-sm`}
                variant={variant}
                size="sm"
                shape="icon"
                aria-label={t`${t(LABEL[variant])} (small icon)`}
              >
                {variant === 'danger' ? <Trash /> : <Plus />}
              </Button>
            ))}
          </Row>
        </Stack>
      </Section>
      <Section
        title={t`Button groups`}
        summary={t`Actions on one thing, drawn as one control; the group sets size and variant.`}
      >
        <Stack>
          <Row caption={t`Secondary, then ghost`}>
            <ButtonGroup aria-label={t`Period`}>
              <Button>{t`Previous`}</Button>
              <Button>{t`Today`}</Button>
              <Button>
                {t`Next`}
                <Arrow />
              </Button>
            </ButtonGroup>
            <ButtonGroup aria-label={t`Zoom`} variant="ghost">
              <Button shape="icon" aria-label={t`Zoom in`}>
                <Plus />
              </Button>
              <Button>{ZOOM_LEVEL}</Button>
              <Button shape="icon" aria-label={t`Download the view`}>
                <Download />
              </Button>
            </ButtonGroup>
          </Row>
          <Row caption={t`Stacked, and filling its box with one button at its own width`}>
            <ButtonGroup aria-label={t`Order`} orientation="vertical">
              <Button>{t`Move up`}</Button>
              <Button>{t`Move down`}</Button>
            </ButtonGroup>
            <div className="w-full max-w-md">
              <ButtonGroup aria-label={t`Review`} fill>
                <Button variant="primary">{t`Approve`}</Button>
                <Button>{t`Request changes`}</Button>
                <Button shape="icon" aria-label={t`More review actions`} className="grow-0">
                  <More />
                </Button>
              </ButtonGroup>
            </div>
          </Row>
        </Stack>
      </Section>
      <Section
        title={t`Disabled and loading`}
        summary={t`Loading disables the button, sets aria-busy and draws a spinner before the label.`}
      >
        <Stack>
          <Row caption={t`Disabled`}>
            {VARIANTS.map((variant) => (
              <Button key={variant} variant={variant} disabled>
                {t(LABEL[variant])}
              </Button>
            ))}
          </Row>
          <Row caption={t`Loading`}>
            {VARIANTS.map((variant) => (
              <Button key={variant} variant={variant} loading>
                {t(LABEL[variant])}
              </Button>
            ))}
          </Row>
          <Row caption={t`Live: click to start a 1.5-second save`}>
            <LiveLoading />
          </Row>
        </Stack>
      </Section>
      <Section title={t`Menu button`} summary={t`A Button as the trigger of a Menu.`}>
        <Row caption={t`Labelled, and icon only`}>
          <Menu>
            <MenuTrigger render={<Button />}>
              {t`Actions`}
              <Chevron />
            </MenuTrigger>
            <MenuContent>
              <MenuItem>{t`Redeploy`}</MenuItem>
              <MenuItem>{t`Roll back`}</MenuItem>
              <MenuSeparator />
              <MenuItem>{t`Delete service`}</MenuItem>
            </MenuContent>
          </Menu>
          <Menu>
            <MenuTrigger
              render={<Button variant="ghost" shape="icon" aria-label={t`More actions`} />}
            >
              <More />
            </MenuTrigger>
            <MenuContent>
              <MenuItem>{t`Copy the id`}</MenuItem>
              <MenuItem>{t`Open the logs`}</MenuItem>
            </MenuContent>
          </Menu>
        </Row>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/forms/buttons')({
  staticData: { title: label(msg`Buttons`) },
  component: ButtonsRoute,
})
