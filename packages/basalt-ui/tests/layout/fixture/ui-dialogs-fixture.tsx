/**
 * The `ui-dialogs` fixture (docs/v3/concepts/primitives-distribution.md section 4, rows 13, 14 and
 * 18): a dialog, an alert dialog, a sheet and a toast stack on their own markup, no shell and no
 * provider. It is the entry the browser tier's `ui-dialogs` story imports; the page renders itself on load.
 *
 * Probes, each a `data-testid`:
 * - `ud-open-dialog`, `ud-open-wide`, `ud-open-wizard`, `ud-open-alert`, `ud-open-sheet`: the
 *   triggers; each overlay holds a field and a `ud-close-*` close button (the wizard's is its own
 *   top-bar close);
 * - `ud-add-toast`: `notify` through the real `ToastHost`; `ud-open-sdk`: a modal UI SDK dialog
 *   (top layer, page inert) with `ud-sdk-toast` inside; `ud-page`: the page content behind every overlay.
 */
import {
  Dialog as SdkDialog,
  DialogContent as SdkDialogContent,
  DialogTitle,
  DialogTrigger as SdkDialogTrigger,
} from '@ui-sdk/react/dialog'
import { createRoot } from 'react-dom/client'
import { WizardDialog } from '../../../src/controls/wizard-dialog'
import { notify } from '../../../src/core/notify'
import { useAppForm } from '../../../src/form'
import { ToastHost } from '../../../src/page/toast-host'
import type { ReactElement } from 'react'
import { Button } from '../../../src/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from '../../../src/ui/dialog'
import { Input } from '../../../src/ui/input'
import { Sheet, SheetClose, SheetContent, SheetTrigger } from '../../../src/ui/sheet'

type Values = { name: string; plan: string }

function Wizard(): ReactElement {
  const form = useAppForm({
    defaultValues: { name: '', plan: 'team' } as Values,
    onSubmit: () => {},
  })
  return (
    <WizardDialog
      form={form}
      submitLabel="Create"
      preview={(v) => <p data-testid="ud-preview">{v.name === '' ? 'Untitled' : v.name}</p>}
      steps={[
        {
          label: 'Name',
          title: 'Name it',
          help: 'What the record is called.',
          valid: (v) => v.name.trim().length > 1,
          summary: (v) => [{ label: 'Name', value: v.name }],
          render: () => (
            <form.AppField name="name">
              {(f) => (
                <f.FormField label="Name" required>
                  {(bind) => <Input {...bind} autoComplete="off" />}
                </f.FormField>
              )}
            </form.AppField>
          ),
        },
        {
          label: 'Plan',
          title: 'Pick a plan',
          valid: () => true,
          summary: (v) => [{ label: 'Plan', value: v.plan }],
          render: () => (
            <form.AppField name="plan">
              {(f) => (
                <f.FormField label="Plan">
                  {(bind) => <Input {...bind} autoComplete="off" />}
                </f.FormField>
              )}
            </form.AppField>
          ),
        },
      ]}
    />
  )
}

const addToast = (): void => {
  notify('success', { title: 'Saved', message: 'Project renamed.' })
}

function Fixture(): ReactElement {
  return (
    <main
      className="flex min-h-dvh flex-col gap-4 bg-background p-4 text-foreground"
      data-testid="ud-page"
    >
      <h1 className="text-lg font-medium">Overlays</h1>
      <div className="flex flex-wrap gap-2">
        <Dialog>
          <DialogTrigger render={<Button data-testid="ud-open-dialog" />}>Rename</DialogTrigger>
          <DialogContent title="Rename project" description="Shown in the sidebar.">
            <Input aria-label="Name" defaultValue="basalt" />
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button data-testid="ud-close-dialog" />}>Cancel</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog>
          <DialogTrigger render={<Button data-testid="ud-open-wide" />}>View</DialogTrigger>
          <DialogContent
            title="report.pdf"
            size="wide"
            meta="2.4 MB, 12 Nov"
            actions={[
              { label: 'Download', icon: () => <svg viewBox="0 0 16 16" />, onClick: () => {} },
            ]}
          >
            <Input aria-label="Note" defaultValue="Quarterly" />
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button data-testid="ud-close-wide" />}>Done</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog>
          <DialogTrigger render={<Button data-testid="ud-open-wizard" />}>New</DialogTrigger>
          <DialogContent title="New record" description="Two steps and a review." split>
            <Wizard />
          </DialogContent>
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="danger" data-testid="ud-open-alert" />}>
            Delete
          </AlertDialogTrigger>
          <AlertDialogContent title="Delete project?" description="This cannot be undone.">
            <DialogClose render={<Button data-testid="ud-close-alert" />}>Cancel</DialogClose>
          </AlertDialogContent>
        </AlertDialog>
        <Sheet>
          <SheetTrigger render={<Button data-testid="ud-open-sheet" />}>Edit</SheetTrigger>
          <SheetContent title="Edit record">
            <Input aria-label="Title" defaultValue="Quarterly report" />
            <SheetClose render={<Button data-testid="ud-close-sheet" />}>Done</SheetClose>
          </SheetContent>
        </Sheet>
        <Button data-testid="ud-add-toast" onClick={addToast}>
          Notify
        </Button>
        <SdkDialog>
          <SdkDialogTrigger data-testid="ud-open-sdk">Top layer</SdkDialogTrigger>
          <SdkDialogContent>
            <DialogTitle>A UI SDK modal</DialogTitle>
            <Button data-testid="ud-sdk-toast" onClick={addToast}>
              Notify
            </Button>
          </SdkDialogContent>
        </SdkDialog>
      </div>
      <p className="max-w-prose text-sm text-muted-foreground">
        The page behind the overlays: it must stay out of reach while one is open and answer again
        once it is closed.
      </p>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(
  <>
    <Fixture />
    <ToastHost />
  </>,
)
