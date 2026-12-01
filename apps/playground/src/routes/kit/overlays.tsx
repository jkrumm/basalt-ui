/**
 * The overlays on a phone (Issue 3207): each list overlay opens as a bottom sheet on a compact
 * viewport with a coarse pointer, and as the anchored popup on a desktop. Open this page at 390 wide
 * with a touch pointer, and at 1440 with a mouse, to see both forms of every part. A part's
 * `present` prop forces `popup` or `sheet`.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { FormField } from 'basalt-ui/controls'
import { Dock, Page, Section } from 'basalt-ui/page'
import { useHotkey } from 'basalt-ui/shell'
import { Button } from 'basalt-ui/ui/button'
import { Card } from 'basalt-ui/ui/card'
import { Combobox } from 'basalt-ui/ui/combobox'
import { DatePicker } from 'basalt-ui/ui/date-picker'
import { Dialog, DialogContent, DialogTrigger } from 'basalt-ui/ui/dialog'
import { Field } from 'basalt-ui/ui/field'
import { Input } from 'basalt-ui/ui/input'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuSub, MenuTrigger } from 'basalt-ui/ui/menu'
import { Popover, PopoverContent, PopoverTrigger } from 'basalt-ui/ui/popover'
import { Select } from 'basalt-ui/ui/select'
import { Sheet, SheetContent, SheetTrigger } from 'basalt-ui/ui/sheet'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { DOCK_RECORD } from '../../demo/untranslated'
import { openPalette } from '../../lib/palette-open'
import { useSpecimen } from './forms/-specimen'

type Translate = ReturnType<typeof useLingui>['t']

const stageOptions = (t: Translate) => [
  { value: 'backlog', label: t(msg`Backlog`) },
  { value: 'build', label: t(msg`Build`) },
  { value: 'review', label: t(msg`Review`) },
  { value: 'shipped', label: t(msg`Shipped`) },
]
const ownerOptions = (t: Translate) =>
  Array.from({ length: 40 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0')
    return { value: `owner-${i + 1}`, label: t(msg`Owner ${n}`) }
  })

function StageField(): ReactElement {
  const { t } = useLingui()
  const field = useSpecimen<string | null>('build')
  return (
    <FormField label={t`Stage`} field={field}>
      {(bind) => <Select {...bind} aria-label={t`Stage`} options={stageOptions(t)} />}
    </FormField>
  )
}

function OwnerField(): ReactElement {
  const { t } = useLingui()
  const field = useSpecimen<string | null>(null)
  return (
    <FormField label={t`Owner`} field={field}>
      {(bind) => (
        <Select
          {...bind}
          aria-label={t`Owner`}
          options={ownerOptions(t)}
          searchable
          placeholder={t`Pick an owner`}
        />
      )}
    </FormField>
  )
}

function AssigneeField(): ReactElement {
  const { t } = useLingui()
  const field = useSpecimen<string | null>(null)
  return (
    <FormField label={t`Assignee`} field={field}>
      {(bind) => (
        <Combobox
          {...bind}
          aria-label={t`Assignee`}
          options={ownerOptions(t)}
          placeholder={t`Search people`}
        />
      )}
    </FormField>
  )
}

function StatusField(): ReactElement {
  const { t } = useLingui()
  const field = useSpecimen<string | null>(null)
  return (
    <FormField label={t`Status`} field={field}>
      {(bind) => (
        <Select
          {...bind}
          aria-label={t`Status`}
          options={stageOptions(t)}
          placeholder={t`Status`}
        />
      )}
    </FormField>
  )
}

function Case({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <Card>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{note}</p>
        {children}
      </div>
    </Card>
  )
}

function DockCase(): ReactElement {
  const { t } = useLingui()
  const [open, setOpen] = useState(false)
  // A key that is no command: it opens a panel of this page only, so the palette does not list it.
  useHotkey('D', () => setOpen((was) => !was))
  return (
    <>
      <Button onClick={() => setOpen(true)}>{t`Open the dock`}</Button>
      {open && (
        <Dock title={DOCK_RECORD} tag="#12" onClose={() => setOpen(false)}>
          <p className="text-sm text-muted-foreground">
            {t`The record rests at half height on a phone and drags to full.`}
          </p>
        </Dock>
      )}
    </>
  )
}

function OverlaysRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-overlays">
      <Section
        title={t`Pickers`}
        summary={t`A list opens as a sheet from the bottom on a phone: rows at 44 px, the search field on top.`}
      >
        <div className="grid gap-2">
          <Case title={t`Select`} note={t`Four options, the check on the chosen one.`}>
            <StageField />
          </Case>
          <Case
            title={t`Select, searchable`}
            note={t`The search field sits at the top of the sheet.`}
          >
            <OwnerField />
          </Case>
          <Case
            title={t`Combobox`}
            note={t`The field on the page opens the sheet; the keyboard rises with its search field.`}
          >
            <AssigneeField />
          </Case>
          <Case title={t`Menu`} note={t`An action sheet: the destructive row last.`}>
            <Menu>
              <MenuTrigger render={<Button />}>{t`Actions`}</MenuTrigger>
              <MenuContent aria-label={t`Actions`}>
                <MenuItem>{t`Rename`}</MenuItem>
                <MenuItem>{t`Duplicate`}</MenuItem>
                <MenuSub label={t`Move to`}>
                  <MenuItem>{t`Inbox`}</MenuItem>
                  <MenuItem>{t`Archive`}</MenuItem>
                </MenuSub>
                <MenuSeparator />
                <MenuItem>{t`Delete`}</MenuItem>
              </MenuContent>
            </Menu>
          </Case>
          <Case title={t`DatePicker`} note={t`The calendar in a sheet with Done.`}>
            <DatePicker aria-label={t`Due date`} defaultValue="2026-11-24" />
          </Case>
        </div>
      </Section>
      <Section
        title={t`Panels`}
        summary={t`A popover stays anchored unless it does not fit; a form dialog and the palette take the whole height.`}
      >
        <div className="grid gap-2">
          <Case title={t`Popover, short`} note={t`Fits next to its trigger: stays a popover.`}>
            <Popover>
              <PopoverTrigger render={<Button />}>{t`Filters`}</PopoverTrigger>
              <PopoverContent aria-label={t`Filters`}>{t`Three filters fit here.`}</PopoverContent>
            </Popover>
          </Case>
          <Case
            title={t`Popover, tall`}
            note={t`Taller than the viewport leaves it: lifts into a sheet.`}
          >
            <Popover>
              <PopoverTrigger render={<Button />}>{t`Release notes`}</PopoverTrigger>
              <PopoverContent aria-label={t`Release notes`}>
                {Array.from({ length: 40 }, (_, i) => {
                  const n = i + 1
                  return <p key={i}>{t`Note ${n}`}</p>
                })}
              </PopoverContent>
            </Popover>
          </Case>
          <Case
            title={t`Dialog, form`}
            note={t`A form takes the full height from the bottom on a phone; a confirm stays centred.`}
          >
            <div className="flex gap-2">
              <Dialog>
                <DialogTrigger render={<Button />}>{t`Edit record`}</DialogTrigger>
                <DialogContent title={t`Edit record`} form>
                  <Field label={t`Name`}>
                    <Input autoComplete="off" />
                  </Field>
                </DialogContent>
              </Dialog>
              <Dialog>
                <DialogTrigger render={<Button variant="secondary" />}>{t`Discard`}</DialogTrigger>
                <DialogContent title={t`Discard changes`} size="sm">
                  {t`The edits are lost.`}
                </DialogContent>
              </Dialog>
            </div>
          </Case>
          <Case title={t`Command palette`} note={t`A full-height sheet with the field on top.`}>
            <Button onClick={openPalette}>{t`Open the palette`}</Button>
          </Case>
          <Case title={t`Dock`} note={t`A sheet with two rests, half and full. D toggles it.`}>
            <DockCase />
          </Case>
          <Case
            title={t`Select inside a Sheet`}
            note={t`Opens a nested sheet; both close in order.`}
          >
            <Sheet>
              <SheetTrigger render={<Button />}>{t`Edit in a sheet`}</SheetTrigger>
              <SheetContent title={t`Edit record`}>
                <StatusField />
              </SheetContent>
            </Sheet>
          </Case>
        </div>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/overlays')({ component: OverlaysRoute })
