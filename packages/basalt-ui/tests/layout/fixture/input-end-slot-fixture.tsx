/**
 * The `input-end-slot` fixture: a read-only value longer than its field, once before a copy button and
 * once before a unit, in a 272 px box.
 */
import { createRoot } from 'react-dom/client'
import { CopyButton } from '../../../src/ui/copy-button'
import { Input } from '../../../src/ui/input'

const URL_VALUE = 'https://example.com/room/arena#Gr%C3%BCne%20Wiese%207'

function Fixture() {
  return (
    <main className="flex w-68 flex-col gap-4 text-foreground">
      <Input
        readOnly
        aria-label="Invite link"
        value={URL_VALUE}
        end={<CopyButton value="x" label="link" size="sm" />}
      />
      <Input readOnly aria-label="Timeout" value={URL_VALUE} end="€ / month" />
    </main>
  )
}

;(window as unknown as { basaltMountFixture: () => void }).basaltMountFixture = () => {}
createRoot(document.getElementById('root')!).render(<Fixture />)
