import { msg } from '@lingui/core/macro'
import { createFileRoute } from '@tanstack/react-router'
import { createAgent } from '@ui-sdk/react/agent'
import { Page } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { Card } from 'basalt-ui/ui/card'
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem } from 'basalt-ui/ui/combobox'
import { Dialog, DialogClose, DialogContent, DialogTrigger } from 'basalt-ui/ui/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from 'basalt-ui/ui/menu'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

/**
 * Spike page (Issue 7189, branch spike/ui-sdk, never merged): a Dialog, a Menu and a Combobox on
 * UI SDK, read and driven through UI SDK's agent bridge. `allow` refuses any step that names
 * "Delete"; its words stay English (a spike page, no catalogue entries); the bridge is on `window.basaltAgent` for the playwright script.
 */
const agent = createAgent({
  allow: (step) => {
    const words = [step.label ?? '', ...step.args.map((a) => String(a))].join(' ')
    return !/\bdelete\b/i.test(words)
  },
})
;(globalThis as { basaltAgent?: typeof agent }).basaltAgent = agent

const OWNERS = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper']

function AgentBridgeRoute(): ReactElement {
  const [log, setLog] = useState<readonly string[]>([])
  const note = (line: string): void => setLog((lines) => [...lines, line])
  return (
    <Page>
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger render={<Button />}>{'Rename project'}</DialogTrigger>
            <DialogContent title="Rename project" description="Shown in the sidebar.">
              <DialogClose render={<Button />}>{'Done'}</DialogClose>
            </DialogContent>
          </Dialog>
          <Menu>
            <MenuTrigger render={<Button />}>{'Actions'}</MenuTrigger>
            <MenuContent>
              <MenuItem value="archive" onClick={() => note('archive')}>
                {'Archive'}
              </MenuItem>
              <MenuItem value="delete" destructive onClick={() => note('delete')}>
                {'Delete'}
              </MenuItem>
            </MenuContent>
          </Menu>
          <Combobox
            items={OWNERS}
            onValueChange={(v) => note(`owner:${String(v)}`)}
            className="w-60"
          >
            <ComboboxInput aria-label="Owner" placeholder="Pick an owner" />
            <ComboboxContent empty="No match">
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxContent>
          </Combobox>
        </div>
        <output data-testid="agent-log" className="mt-3 block text-xs text-muted-foreground">
          {log.join(' ')}
        </output>
      </Card>
    </Page>
  )
}

export const Route = createFileRoute('/kit/agent-bridge')({
  staticData: { title: label(msg`Agent bridge`) },
  component: AgentBridgeRoute,
})
