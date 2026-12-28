/**
 * The `ui-popups` fixture (docs/v3/concepts/primitives-distribution.md section 4, rows 15 to 17): a
 * popover, a tooltip, a menu with every part, a trigger-less menu on a virtual anchor, and a dialog
 * that holds a popover, and a row of list popups (select, combobox, autocomplete, model picker), on their own markup, no shell and no provider. It is the entry the browser tier's `ui-popups` story imports; the page renders itself on load.
 *
 * Probes, each a `data-testid`:
 * - `up-open-popover`, `up-open-menu`, `up-tip`, `up-open-virtual`, `up-open-dialog`: the triggers
 *   (`up-tip` is the tooltip's trigger, opened by hover or keyboard focus);
 * - `up-popover-input`: the field inside the popover; `up-virtual-first`: the first item of the
 *   virtual menu; `up-nested-popover`, `up-dialog-menu`: the popover and menu triggers inside the
 *   dialog;
 * - `up-page`: the page content behind every overlay.
 */
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { ModelPicker } from '../../../src/ai/model-picker'
import { Button } from '../../../src/ui/button'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  Combobox,
} from '../../../src/ui/combobox'
import { Dialog, DialogContent, DialogTrigger } from '../../../src/ui/dialog'
import { Input } from '../../../src/ui/input'
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuTrigger,
} from '../../../src/ui/menu'
import { Popover, PopoverContent, PopoverTrigger } from '../../../src/ui/popover'
import { Select } from '../../../src/ui/select'
import { Tooltip } from '../../../src/ui/tooltip'

const FRUIT = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear' },
]

/** Every list popup that is not a dialog by role, each in a probe box of its own. */
function Lists(): ReactElement {
  return (
    <div className="flex flex-wrap gap-2">
      <div data-testid="up-select" className="w-40">
        <Select aria-label="Fruit" options={FRUIT} />
      </div>
      <div data-testid="up-search-select" className="w-40">
        <Select aria-label="Searched fruit" options={FRUIT} searchable />
      </div>
      <div data-testid="up-combobox" className="w-40">
        <Combobox aria-label="Picked fruit" options={FRUIT} />
      </div>
      <div data-testid="up-button-combobox" className="w-40">
        <Combobox aria-label="Chosen fruit" options={FRUIT} trigger="button" />
      </div>
      <div data-testid="up-modal-combobox" className="w-40">
        <Combobox aria-label="Locked fruit" options={FRUIT} modal />
      </div>
      <div data-testid="up-autocomplete" className="w-40">
        <Autocomplete items={['Apple', 'Pear']}>
          <AutocompleteInput aria-label="Typed fruit" />
          <AutocompleteContent>
            {(item: string) => (
              <AutocompleteItem key={item} value={item}>
                {item}
              </AutocompleteItem>
            )}
          </AutocompleteContent>
        </Autocomplete>
      </div>
      <div data-testid="up-model">
        <ModelPicker aria-label="Model" options={FRUIT} />
      </div>
    </div>
  )
}

/** The viewport-space point the virtual menu opens at. */
const POINT = { x: 120, y: 260 }

function VirtualMenu(): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button data-testid="up-open-virtual" onClick={() => setOpen(true)}>
        Context
      </Button>
      <Menu open={open} onOpenChange={setOpen}>
        <MenuContent
          aria-label="Photo actions"
          anchor={{
            getBoundingClientRect: () => new DOMRect(POINT.x, POINT.y, 0, 0),
          }}
        >
          <MenuItem data-testid="up-virtual-first">Open</MenuItem>
          <MenuItem>Rename</MenuItem>
        </MenuContent>
      </Menu>
    </>
  )
}

function Fixture(): ReactElement {
  const [sort, setSort] = useState('name')
  return (
    <main
      className="flex min-h-dvh flex-col gap-4 bg-background p-4 text-foreground"
      data-testid="up-page"
    >
      <h1 className="text-lg font-medium">Popups</h1>
      <div className="flex flex-wrap gap-2">
        <Popover>
          <PopoverTrigger render={<Button data-testid="up-open-popover" />}>Filters</PopoverTrigger>
          <PopoverContent aria-label="Filters" align="start">
            <Input aria-label="Name" defaultValue="basalt" data-testid="up-popover-input" />
          </PopoverContent>
        </Popover>
        <Tooltip label="Copy link">
          <Button shape="icon" aria-label="Copy link" data-testid="up-tip">
            #
          </Button>
        </Tooltip>
        <Menu>
          <MenuTrigger render={<Button data-testid="up-open-menu" />}>Actions</MenuTrigger>
          <MenuContent align="start">
            <MenuItem>Rename</MenuItem>
            <MenuGroup label="Move to">
              <MenuItem>Inbox</MenuItem>
              <MenuSub label="Folder">
                <MenuItem>Archive</MenuItem>
                <MenuItem>Trash</MenuItem>
              </MenuSub>
            </MenuGroup>
            <MenuSeparator />
            <MenuCheckboxItem defaultChecked>Show grid</MenuCheckboxItem>
            <MenuRadioGroup value={sort} onValueChange={setSort}>
              <MenuRadioItem value="name">Name</MenuRadioItem>
              <MenuRadioItem value="date">Date</MenuRadioItem>
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <VirtualMenu />
        <Dialog>
          <DialogTrigger render={<Button data-testid="up-open-dialog" />}>Rename</DialogTrigger>
          <DialogContent title="Rename project">
            <Popover>
              <PopoverTrigger render={<Button data-testid="up-nested-popover" />}>
                Hint
              </PopoverTrigger>
              <PopoverContent aria-label="Hint">Letters and dashes only.</PopoverContent>
            </Popover>
            <Menu>
              <MenuTrigger render={<Button data-testid="up-dialog-menu" />}>Download</MenuTrigger>
              <MenuContent>
                <MenuItem>Original</MenuItem>
                <MenuItem>Web size</MenuItem>
              </MenuContent>
            </Menu>
            <div data-testid="up-dialog-combobox">
              <Combobox aria-label="Owner" options={FRUIT} />
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <Lists />
      <p className="max-w-prose text-sm text-muted-foreground">
        The page behind the overlays: it must answer again once an overlay is closed.
      </p>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
createRoot(container).render(<Fixture />)
