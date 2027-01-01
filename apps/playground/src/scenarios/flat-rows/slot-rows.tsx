/**
 * What a flat row carries beside its columns: an area below it, a text lead, two buttons with words
 * before them, a picture that could not load, and a link that opens beside the list.
 */
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Check } from 'lucide-react'
import { externalHref } from 'basalt-ui'
import { RowList } from 'basalt-ui/cards'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { FLAT_ROWS } from '../../demo/untranslated'

/** Not an image, so the browser reports a failed load without asking the network. */
const UNREADABLE = 'data:image/png;base64,AAAA'

export function SlotRows(): ReactElement {
  const [picked, setPicked] = useState<string | null>(null)
  return (
    <>
      <RowList
        size={48}
        label={FLAT_ROWS.slotsList}
        items={[
          {
            label: FLAT_ROWS.question,
            lead: '1',
            data: { 'data-testid': 'slot-question' },
            below: (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => setPicked(null)}>
                  {FLAT_ROWS.yes}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setPicked(null)}>
                  {FLAT_ROWS.later}
                </Button>
                <Input
                  aria-label={FLAT_ROWS.words}
                  placeholder={FLAT_ROWS.wordsHint}
                  className="min-w-48 flex-1"
                />
              </div>
            ),
          },
          {
            label: FLAT_ROWS.queued,
            signAct: { icon: Check, label: FLAT_ROWS.undo, onPress: () => setPicked(null) },
            actNote: FLAT_ROWS.behind,
            act: { label: FLAT_ROWS.undo, onClick: () => setPicked(null) },
            secondAct: { label: FLAT_ROWS.look, href: externalHref('https://example.com/look') },
          },
          {
            key: 'opens',
            label: FLAT_ROWS.opens,
            lead: '3',
            href: '#opens',
            onClick: (event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return
              event.preventDefault()
              setPicked('opens')
            },
          },
        ]}
        active={picked}
      />
      <RowList size={72} items={[{ label: FLAT_ROWS.broken72, picture: UNREADABLE }]} />
    </>
  )
}
